using System.Data.Common;
using Dapper;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Data;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Invitations.GetProviderInvitations;

internal sealed class GetProviderInvitationsQueryHandler(
    IDbConnectionFactory dbConnectionFactory,
    IDateTimeProvider dateTimeProvider) : IQueryHandler<GetProviderInvitationsQuery, List<ProviderInvitationResponse>>
{
    public async Task<Result<List<ProviderInvitationResponse>>> Handle(
        GetProviderInvitationsQuery query, CancellationToken cancellationToken)
    {
        await using DbConnection connection = await dbConnectionFactory.OpenConnectionAsync();

        bool providerExists = await connection.ExecuteScalarAsync<bool>(new CommandDefinition(
            "SELECT EXISTS (SELECT 1 FROM providers WHERE id = @ProviderId)",
            new { query.ProviderId },
            cancellationToken: cancellationToken));
        if (!providerExists)
        {
            return Result.Failure<List<ProviderInvitationResponse>>(ProviderErrors.NotFound);
        }

        const string sql = $"""
            SELECT
                id AS {nameof(InvitationRow.Id)},
                email AS {nameof(InvitationRow.Email)},
                language AS {nameof(InvitationRow.Language)},
                created_at_utc AS {nameof(InvitationRow.CreatedAtUtc)},
                expires_at_utc AS {nameof(InvitationRow.ExpiresAtUtc)},
                opened_at_utc AS {nameof(InvitationRow.OpenedAtUtc)},
                revoked_at_utc AS {nameof(InvitationRow.RevokedAtUtc)},
                claimed_at_utc AS {nameof(InvitationRow.ClaimedAtUtc)}
            FROM provider_invitations
            WHERE provider_id = @ProviderId
            ORDER BY created_at_utc DESC, id DESC
            """;

        IEnumerable<InvitationRow> rows = await connection.QueryAsync<InvitationRow>(
            new CommandDefinition(sql, new { query.ProviderId }, cancellationToken: cancellationToken));
        DateTime utcNow = dateTimeProvider.UtcNow;

        return rows
            .Select(r => new ProviderInvitationResponse
            {
                Id = r.Id,
                Email = r.Email,
                Language = LanguageCodes.FromCode(r.Language),
                Status = ProviderInvitation.GetStatus(
                    r.ExpiresAtUtc, r.OpenedAtUtc, r.RevokedAtUtc, r.ClaimedAtUtc, utcNow),
                CreatedAtUtc = r.CreatedAtUtc,
                ExpiresAtUtc = r.ExpiresAtUtc,
                OpenedAtUtc = r.OpenedAtUtc,
                RevokedAtUtc = r.RevokedAtUtc,
                ClaimedAtUtc = r.ClaimedAtUtc
            })
            .ToList();
    }

    private sealed class InvitationRow
    {
        public Guid Id { get; init; }
        public string? Email { get; init; }
        public string Language { get; init; } = string.Empty;
        public DateTime CreatedAtUtc { get; init; }
        public DateTime ExpiresAtUtc { get; init; }
        public DateTime? OpenedAtUtc { get; init; }
        public DateTime? RevokedAtUtc { get; init; }
        public DateTime? ClaimedAtUtc { get; init; }
    }
}
