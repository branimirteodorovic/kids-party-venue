using System.Data.Common;
using Dapper;
using KidsPartyVenue.Application.Abstractions.Localization;
using KidsPartyVenue.Application.Abstractions.Storage;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Data;
using KidsPartyVenue.Application.Lookups;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Offerings;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Slugs;
using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.Application.Providers.GetPublicProvider;

internal sealed class GetPublicProviderQueryHandler(
    IDbConnectionFactory dbConnectionFactory,
    ILanguageContext languageContext,
    IFileStorage fileStorage,
    ICacheService cacheService) : IQueryHandler<GetPublicProviderQuery, PublicProviderResponse>
{
    // Any status: the page query below decides visibility, and a slug's provider never changes
    private const string IdSql = "SELECT id FROM providers WHERE slug = @Slug;";

    private const string PageSql = $"""
        SELECT
            p.id AS {nameof(ProviderRow.Id)},
            p.slug AS {nameof(ProviderRow.Slug)},
            p.name AS {nameof(ProviderRow.Name)},
            p.category AS {nameof(ProviderRow.Category)},
            p.description AS {nameof(ProviderRow.Description)},
            p.address AS {nameof(ProviderRow.Address)},
            ST_Y(p.location::geometry) AS {nameof(ProviderRow.Latitude)},
            ST_X(p.location::geometry) AS {nameof(ProviderRow.Longitude)},
            p.phone AS {nameof(ProviderRow.Phone)},
            p.area_label AS {nameof(ProviderRow.AreaLabel)},
            p.transit_note AS {nameof(ProviderRow.TransitNote)},
            p.parking_note AS {nameof(ProviderRow.ParkingNote)},
            p.tour_url AS {nameof(ProviderRow.TourUrl)},
            p.claimed_at_utc IS NOT NULL AS {nameof(ProviderRow.IsClaimed)},
            p.booking_deposit_type AS {nameof(ProviderRow.DepositType)},
            p.booking_deposit_value AS {nameof(ProviderRow.DepositValue)},
            p.booking_deposit_due_days AS {nameof(ProviderRow.DepositDueDays)},
            p.booking_final_child_count_days AS {nameof(ProviderRow.FinalChildCountDays)},
            p.venue_max_children AS {nameof(ProviderRow.MaxChildren)},
            p.venue_max_adults AS {nameof(ProviderRow.MaxAdults)},
            p.venue_min_age AS {nameof(ProviderRow.MinAge)},
            p.venue_max_age AS {nameof(ProviderRow.MaxAge)},
            p.venue_own_cake AS {nameof(ProviderRow.OwnCake)},
            p.venue_own_cake_fee AS {nameof(ProviderRow.OwnCakeFee)},
            p.venue_own_food_and_drinks AS {nameof(ProviderRow.OwnFoodAndDrinks)},
            p.venue_own_food_and_drinks_fee AS {nameof(ProviderRow.OwnFoodAndDrinksFee)},
            p.venue_party AS {nameof(ProviderRow.Party)},
            p.venue_allergies AS {nameof(ProviderRow.Allergies)},
            p.venue_card_payment AS {nameof(ProviderRow.CardPayment)},
            p.venue_extra_children AS {nameof(ProviderRow.ExtraChildren)},
            p.venue_own_animator AS {nameof(ProviderRow.OwnAnimator)}
        FROM providers p
        WHERE p.id = @ProviderId AND {ProviderSql.PubliclyVisible};

        SELECT c.id AS {nameof(PublicCityResponse.Id)}, c.slug AS {nameof(PublicCityResponse.Slug)},
               {LookupSql.Name} AS {nameof(PublicCityResponse.Name)},
               COALESCE({LookupSql.LocativeName}, {LookupSql.Name}) AS {nameof(PublicCityResponse.LocativeName)}
        FROM cities c
        JOIN providers p ON p.city_id = c.id
        WHERE p.id = @ProviderId;

        SELECT d.id AS {nameof(PublicDistrictResponse.Id)}, d.slug AS {nameof(PublicDistrictResponse.Slug)},
               {LookupSql.Name} AS {nameof(PublicDistrictResponse.Name)}
        FROM districts d
        JOIN providers p ON p.district_id = d.id
        WHERE p.id = @ProviderId;

        SELECT a.id AS {nameof(PublicAmenityResponse.Id)}, a.slug AS {nameof(PublicAmenityResponse.Slug)},
               {LookupSql.Name} AS {nameof(PublicAmenityResponse.Name)}
        FROM amenities a
        JOIN provider_amenities pa ON pa.amenity_id = a.id
        WHERE pa.provider_id = @ProviderId
        ORDER BY a.sort_order, a.slug;

        SELECT question AS {nameof(QuestionResponse.Question)}, answer AS {nameof(QuestionResponse.Answer)}
        FROM provider_questions
        WHERE provider_id = @ProviderId
        ORDER BY position;

        SELECT icon AS {nameof(HighlightResponse.Icon)}, title AS {nameof(HighlightResponse.Title)},
               note AS {nameof(HighlightResponse.Note)}
        FROM provider_highlights
        WHERE provider_id = @ProviderId
        ORDER BY position;

        SELECT id AS {nameof(ExtraResponse.Id)}, name AS {nameof(ExtraResponse.Name)},
               note AS {nameof(ExtraResponse.Note)}, price AS {nameof(ExtraResponse.Price)}
        FROM provider_extras
        WHERE provider_id = @ProviderId
        ORDER BY position;

        SELECT {ProviderMediaRow.Columns}
        FROM provider_media
        WHERE provider_id = @ProviderId AND NOT is_pending
        ORDER BY position;

        {OfferingSql.Active}
        """;

    public async Task<Result<PublicProviderResponse>> Handle(GetPublicProviderQuery query, CancellationToken cancellationToken)
    {
        string slug = query.Slug.ToLowerInvariant();
        if (!UrlSlug.IsValid(slug))
        {
            return Result.Failure<PublicProviderResponse>(ProviderErrors.NotFound);
        }

        // Misses are removed right after, so a provider created or published later shows up at once
        string slugKey = ProviderCache.SlugKey(slug);
        Guid? providerId = await cacheService.GetOrCreateAsync(
            slugKey,
            token => LoadIdAsync(slug, token),
            ProviderCache.Expiration,
            cancellationToken: cancellationToken);

        if (providerId is not Guid id)
        {
            await cacheService.RemoveAsync(slugKey, cancellationToken);
            return Result.Failure<PublicProviderResponse>(ProviderErrors.NotFound);
        }

        string language = languageContext.Current.ToCode();
        string pageKey = ProviderCache.PageKey(id, language);
        PublicProviderResponse? page = await cacheService.GetOrCreateAsync(
            pageKey,
            token => LoadPageAsync(id, language, token),
            ProviderCache.Expiration,
            [ProviderCache.Tag(id), LookupsCache.Tag],
            cancellationToken);

        if (page is null)
        {
            await cacheService.RemoveAsync(pageKey, cancellationToken);
            return Result.Failure<PublicProviderResponse>(ProviderErrors.NotFound);
        }

        return page;
    }

    private async ValueTask<Guid?> LoadIdAsync(string slug, CancellationToken cancellationToken)
    {
        await using DbConnection dbConnection = await dbConnectionFactory.OpenConnectionAsync();

        return await dbConnection.QuerySingleOrDefaultAsync<Guid?>(
            new CommandDefinition(IdSql, new { Slug = slug }, cancellationToken: cancellationToken));
    }

    private async ValueTask<PublicProviderResponse?> LoadPageAsync(Guid providerId, string language, CancellationToken cancellationToken)
    {
        await using DbConnection dbConnection = await dbConnectionFactory.OpenConnectionAsync();

        await using SqlMapper.GridReader grid = await dbConnection.QueryMultipleAsync(
            new CommandDefinition(PageSql, new { ProviderId = providerId, Language = language }, cancellationToken: cancellationToken));

        ProviderRow? row = await grid.ReadSingleOrDefaultAsync<ProviderRow>();
        if (row is null)
        {
            return null;
        }

        PublicCityResponse city = await grid.ReadSingleAsync<PublicCityResponse>();
        PublicDistrictResponse? district = await grid.ReadSingleOrDefaultAsync<PublicDistrictResponse>();
        List<PublicAmenityResponse> amenities = [.. await grid.ReadAsync<PublicAmenityResponse>()];
        List<QuestionResponse> questions = [.. await grid.ReadAsync<QuestionResponse>()];
        List<HighlightResponse> highlights = [.. await grid.ReadAsync<HighlightResponse>()];
        List<ExtraResponse> extras = [.. await grid.ReadAsync<ExtraResponse>()];
        List<MediaResponse> media =
            [.. (await grid.ReadAsync<ProviderMediaRow>()).Select(m => m.ToResponse(row.Id, fileStorage))];
        List<OfferingResponse> offerings = await OfferingSql.ReadAsync(grid, withVersion: false);

        return new PublicProviderResponse
        {
            Id = row.Id,
            Slug = row.Slug,
            Name = row.Name,
            Category = Enum.Parse<ProviderCategory>(row.Category),
            Description = row.Description,
            Address = row.Address,
            City = city,
            District = district,
            Latitude = row.Latitude,
            Longitude = row.Longitude,
            Phone = row.Phone,
            AreaLabel = row.AreaLabel,
            TransitNote = row.TransitNote,
            ParkingNote = row.ParkingNote,
            TourUrl = row.TourUrl,
            Highlights = highlights,
            Offerings = offerings,
            Extras = extras,
            Media = media,
            IsClaimed = row.IsClaimed,
            BookingPolicy = row.DepositType is null
                ? null
                : new BookingPolicyResponse(
                    Enum.Parse<DepositType>(row.DepositType),
                    row.DepositValue,
                    row.DepositDueDays,
                    row.FinalChildCountDays!.Value),
            VenueDetails = row.MaxChildren is null
                ? null
                : new VenueDetailsResponse(
                    row.MaxChildren.Value,
                    row.MaxAdults,
                    row.MinAge!.Value,
                    row.MaxAge!.Value),
            VenueAnswers = ToVenueAnswers(row),
            Questions = questions,
            Amenities = amenities
        };
    }

    private static VenueAnswersResponse? ToVenueAnswers(ProviderRow row) =>
        row.OwnCake is null && row.OwnFoodAndDrinks is null && row.Party is null && row.Allergies is null
        && row.CardPayment is null && row.ExtraChildren is null && row.OwnAnimator is null
            ? null
            : new VenueAnswersResponse(
                ParseOrNull<BringOwnRule>(row.OwnCake),
                row.OwnCakeFee,
                ParseOrNull<BringOwnRule>(row.OwnFoodAndDrinks),
                row.OwnFoodAndDrinksFee,
                ParseOrNull<PartyPrivacy>(row.Party),
                row.Allergies,
                row.CardPayment,
                row.ExtraChildren,
                ParseOrNull<BringOwnRule>(row.OwnAnimator));

    private static T? ParseOrNull<T>(string? value)
        where T : struct, Enum =>
        value is null ? null : Enum.Parse<T>(value);

    // The owned types share the providers row, and their check constraints make each set all-null or complete
    private sealed class ProviderRow
    {
        public Guid Id { get; init; }
        public string Slug { get; init; } = string.Empty;
        public string Name { get; init; } = string.Empty;
        public string Category { get; init; } = string.Empty;
        public string? Description { get; init; }
        public string Address { get; init; } = string.Empty;
        public double Latitude { get; init; }
        public double Longitude { get; init; }
        public string? Phone { get; init; }
        public string? AreaLabel { get; init; }
        public string? TransitNote { get; init; }
        public string? ParkingNote { get; init; }
        public string? TourUrl { get; init; }
        public bool IsClaimed { get; init; }
        public string? DepositType { get; init; }
        public decimal? DepositValue { get; init; }
        public int? DepositDueDays { get; init; }
        public int? FinalChildCountDays { get; init; }
        public int? MaxChildren { get; init; }
        public int? MaxAdults { get; init; }
        public int? MinAge { get; init; }
        public int? MaxAge { get; init; }
        public string? OwnCake { get; init; }
        public int? OwnCakeFee { get; init; }
        public string? OwnFoodAndDrinks { get; init; }
        public int? OwnFoodAndDrinksFee { get; init; }
        public string? Party { get; init; }
        public string? Allergies { get; init; }
        public bool? CardPayment { get; init; }
        public string? ExtraChildren { get; init; }
        public string? OwnAnimator { get; init; }
    }
}
