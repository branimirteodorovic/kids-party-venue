using System.Data.Common;
using Dapper;
using KidsPartyVenue.Application.Abstractions.Localization;
using KidsPartyVenue.Application.Abstractions.Storage;
using KidsPartyVenue.Application.Data;
using KidsPartyVenue.Application.Lookups;
using KidsPartyVenue.Application.Providers;
using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Invitations.OpenInvitation;

internal sealed class InvitedProfileLookup(
    IDbConnectionFactory dbConnectionFactory,
    ILanguageContext languageContext,
    IFileStorage fileStorage) : IInvitedProfileLookup
{
    public async Task<InvitedProfileResponse> GetAsync(Guid providerId, CancellationToken cancellationToken)
    {
        await using DbConnection connection = await dbConnectionFactory.OpenConnectionAsync();

        const string sql = $"""
            SELECT
                p.address AS {nameof(ProfileRow.Address)},
                (SELECT {LookupSql.Name} FROM cities WHERE id = p.city_id) AS {nameof(ProfileRow.CityName)},
                (SELECT {LookupSql.Name} FROM districts WHERE id = p.district_id) AS {nameof(ProfileRow.DistrictName)},
                p.venue_max_children AS {nameof(ProfileRow.MaxChildren)},
                (SELECT count(*)::int FROM offerings o WHERE o.provider_id = p.id AND o.archived_at_utc IS NULL)
                    AS {nameof(ProfileRow.OfferingCount)},
                (SELECT m.id FROM provider_media m WHERE m.provider_id = p.id AND NOT m.is_pending ORDER BY m.position LIMIT 1)
                    AS {nameof(ProfileRow.CoverId)},
                (SELECT count(*)::int FROM provider_media m WHERE m.provider_id = p.id AND NOT m.is_pending)
                    AS {nameof(ProfileRow.PhotoCount)}
            FROM providers p
            WHERE p.id = @ProviderId
            """;

        ProfileRow row = await connection.QuerySingleAsync<ProfileRow>(new CommandDefinition(
            sql,
            new { ProviderId = providerId, Language = languageContext.Current.ToCode() },
            cancellationToken: cancellationToken));

        return new InvitedProfileResponse
        {
            Address = row.Address,
            CityName = row.CityName,
            DistrictName = row.DistrictName,
            MaxChildren = row.MaxChildren,
            OfferingCount = row.OfferingCount,
            CoverUrl = row.CoverId is { } coverId ? fileStorage.GetUrl(providerId, coverId, 800) : null,
            PhotoCount = row.PhotoCount
        };
    }

    private sealed class ProfileRow
    {
        public string Address { get; init; } = string.Empty;
        public string CityName { get; init; } = string.Empty;
        public string? DistrictName { get; init; }
        public int? MaxChildren { get; init; }
        public int OfferingCount { get; init; }
        public Guid? CoverId { get; init; }
        public int PhotoCount { get; init; }
    }
}
