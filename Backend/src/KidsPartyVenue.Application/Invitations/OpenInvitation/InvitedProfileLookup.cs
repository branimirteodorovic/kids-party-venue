using System.Data.Common;
using Dapper;
using KidsPartyVenue.Application.Abstractions.Localization;
using KidsPartyVenue.Application.Data;
using KidsPartyVenue.Application.Lookups;
using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Invitations.OpenInvitation;

internal sealed class InvitedProfileLookup(
    IDbConnectionFactory dbConnectionFactory,
    ILanguageContext languageContext) : IInvitedProfileLookup
{
    public async Task<InvitedProfileResponse> GetAsync(Guid providerId, CancellationToken cancellationToken)
    {
        await using DbConnection connection = await dbConnectionFactory.OpenConnectionAsync();

        const string sql = $"""
            SELECT
                p.address AS {nameof(InvitedProfileResponse.Address)},
                (SELECT {LookupSql.Name} FROM cities WHERE id = p.city_id) AS {nameof(InvitedProfileResponse.CityName)},
                (SELECT {LookupSql.Name} FROM districts WHERE id = p.district_id) AS {nameof(InvitedProfileResponse.DistrictName)},
                p.venue_max_children AS {nameof(InvitedProfileResponse.MaxChildren)},
                (SELECT count(*)::int FROM offerings o WHERE o.provider_id = p.id AND o.archived_at_utc IS NULL)
                    AS {nameof(InvitedProfileResponse.OfferingCount)}
            FROM providers p
            WHERE p.id = @ProviderId
            """;

        return await connection.QuerySingleAsync<InvitedProfileResponse>(new CommandDefinition(
            sql,
            new { ProviderId = providerId, Language = languageContext.Current.ToCode() },
            cancellationToken: cancellationToken));
    }
}
