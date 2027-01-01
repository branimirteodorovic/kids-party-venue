using System.Data.Common;
using Dapper;
using KidsPartyVenue.Application.Abstractions.Localization;
using KidsPartyVenue.Application.Abstractions.Search;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Data;
using KidsPartyVenue.Application.Lookups;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.ParseSearch;

internal sealed class ParseSearchQueryHandler(
    IDbConnectionFactory dbConnectionFactory,
    ILanguageContext languageContext,
    IVenueQueryParser venueQueryParser,
    ICacheService cacheService) : IQueryHandler<ParseSearchQuery, ParseSearchResponse>
{
    private const string Sql = $"""
        SELECT EXISTS (
            SELECT 1
            FROM cities c
            JOIN city_categories cc ON cc.city_id = c.id
            WHERE c.slug = @City AND cc.category = @Category);

        SELECT slug AS {nameof(VenueQueryOption.Slug)}, {LookupSql.Name} AS {nameof(VenueQueryOption.Name)}
        FROM districts
        WHERE city_id = (SELECT c.id FROM cities c WHERE c.slug = @City)
        ORDER BY slug;

        SELECT slug AS {nameof(VenueQueryOption.Slug)}, {LookupSql.Name} AS {nameof(VenueQueryOption.Name)}
        FROM amenities
        ORDER BY sort_order, slug;
        """;

    public async Task<Result<ParseSearchResponse>> Handle(ParseSearchQuery query, CancellationToken cancellationToken)
    {
        Language language = languageContext.Current;
        string key = ParseSearchCache.Key(query, language.ToCode());

        // Finishes even when the parent leaves. Otherwise the cache could keep an entry that is never removed below. The
        // parser's timeout limits the wait.
        CachedParse outcome = await cacheService.GetOrCreateAsync(
            key,
            token => ParseAsync(query, language, token),
            ParseSearchCache.Expiration,
            [LookupsCache.Tag],
            CancellationToken.None);

        // Removed right after: a failure can pass, and what wasn't understood is the parent's own words
        if (outcome.Response is not { NotUnderstood.Count: 0 })
        {
            await cacheService.RemoveAsync(key, CancellationToken.None);
        }

        return outcome.Response is null ? Result.Failure<ParseSearchResponse>(outcome.Error!) : outcome.Response;
    }

    private async ValueTask<CachedParse> ParseAsync(ParseSearchQuery query, Language language, CancellationToken cancellationToken)
    {
        VenueQueryText? text = await LoadOptionsAsync(query, language, cancellationToken);
        if (text is null)
        {
            return new CachedParse(null, SearchErrors.CategoryNotOpen);
        }

        Result<ParsedVenueQuery> parsed = await venueQueryParser.ParseAsync(text, cancellationToken);

        return parsed.IsFailure
            ? new CachedParse(null, parsed.Error)
            : new CachedParse(ParsedVenueQueryCheck.Check(parsed.Value, query, text), null);
    }

    /// <summary>Null when the category isn't open in the city. Closes its connection before the slow call to the model.</summary>
    private async Task<VenueQueryText?> LoadOptionsAsync(
        ParseSearchQuery query,
        Language language,
        CancellationToken cancellationToken)
    {
        await using DbConnection dbConnection = await dbConnectionFactory.OpenConnectionAsync();

        await using SqlMapper.GridReader grid = await dbConnection.QueryMultipleAsync(new CommandDefinition(
            Sql,
            new { query.City, Category = query.Category.ToString(), Language = language.ToCode() },
            cancellationToken: cancellationToken));

        bool isOpen = await grid.ReadSingleAsync<bool>();
        List<VenueQueryOption> districts = [.. await grid.ReadAsync<VenueQueryOption>()];
        List<VenueQueryOption> amenities = [.. await grid.ReadAsync<VenueQueryOption>()];

        return isOpen ? new VenueQueryText(query.Text, language, districts, amenities) : null;
    }

    /// <summary>The checked filters, or why there are none. This is what the cache holds.</summary>
    private sealed record CachedParse(ParseSearchResponse? Response, Error? Error);
}
