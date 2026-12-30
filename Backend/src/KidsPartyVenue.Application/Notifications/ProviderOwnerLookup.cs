using System.Data.Common;
using Dapper;
using KidsPartyVenue.Application.Data;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Notifications;

internal sealed class ProviderOwnerLookup(IDbConnectionFactory dbConnectionFactory) : IProviderOwnerLookup
{
    public async Task<IReadOnlyList<ProviderOwner>> GetAsync(Guid providerId, CancellationToken cancellationToken)
    {
        await using DbConnection connection = await dbConnectionFactory.OpenConnectionAsync();

        const string sql = $"""
            SELECT
                m.user_id AS {nameof(OwnerRow.UserId)},
                u.email AS {nameof(OwnerRow.Email)},
                u.email_confirmed AS {nameof(OwnerRow.EmailConfirmed)},
                up.preferred_language AS {nameof(OwnerRow.Language)},
                p.name AS {nameof(OwnerRow.ProviderName)}
            FROM provider_members m
            JOIN providers p ON p.id = m.provider_id
            JOIN identity.users u ON u.id = m.user_id
            JOIN user_profiles up ON up.id = m.user_id
            WHERE m.provider_id = @ProviderId
              AND m.role = @Role
            ORDER BY m.joined_at_utc, m.user_id
            """;

        IEnumerable<OwnerRow> rows = await connection.QueryAsync<OwnerRow>(new CommandDefinition(
            sql,
            new { ProviderId = providerId, Role = nameof(ProviderMemberRole.Owner) },
            cancellationToken: cancellationToken));

        return rows
            .Select(r => new ProviderOwner(r.UserId, r.Email, r.EmailConfirmed, LanguageCodes.FromCode(r.Language), r.ProviderName))
            .ToList();
    }

    private sealed class OwnerRow
    {
        public Guid UserId { get; init; }
        public string Email { get; init; } = string.Empty;
        public bool EmailConfirmed { get; init; }
        public string Language { get; init; } = string.Empty;
        public string ProviderName { get; init; } = string.Empty;
    }
}
