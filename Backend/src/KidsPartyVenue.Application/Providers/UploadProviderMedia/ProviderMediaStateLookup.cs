using System.Data.Common;
using Dapper;
using KidsPartyVenue.Application.Data;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.UploadProviderMedia;

internal sealed class ProviderMediaStateLookup(IDbConnectionFactory dbConnectionFactory) : IProviderMediaStateLookup
{
    public async Task<ProviderMediaState?> FindAsync(Guid providerId, CancellationToken cancellationToken)
    {
        await using DbConnection connection = await dbConnectionFactory.OpenConnectionAsync();

        const string sql = $"""
            SELECT
                p.status AS {nameof(StateRow.Status)},
                (SELECT count(*)::int FROM provider_media m WHERE m.provider_id = p.id) AS {nameof(StateRow.MediaCount)}
            FROM providers p
            WHERE p.id = @ProviderId
            """;

        StateRow? row = await connection.QuerySingleOrDefaultAsync<StateRow>(
            new CommandDefinition(sql, new { ProviderId = providerId }, cancellationToken: cancellationToken));

        return row is null ? null : new ProviderMediaState(Enum.Parse<ProviderStatus>(row.Status), row.MediaCount);
    }

    private sealed class StateRow
    {
        public string Status { get; init; } = string.Empty;
        public int MediaCount { get; init; }
    }
}
