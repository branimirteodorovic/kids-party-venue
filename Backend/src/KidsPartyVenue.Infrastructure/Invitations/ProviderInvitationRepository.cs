using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Infrastructure.Database;
using Microsoft.EntityFrameworkCore;

namespace KidsPartyVenue.Infrastructure.Invitations;

internal sealed class ProviderInvitationRepository(KidsPartyVenueDbContext context) : IProviderInvitationRepository
{
    public Task<ProviderInvitation?> GetByIdAsync(Guid invitationId, CancellationToken cancellationToken) =>
        context.ProviderInvitations.SingleOrDefaultAsync(i => i.Id == invitationId, cancellationToken);

    public Task<ProviderInvitation?> GetByTokenHashAsync(string tokenHash, CancellationToken cancellationToken) =>
        context.ProviderInvitations.SingleOrDefaultAsync(i => i.TokenHash == tokenHash, cancellationToken);

    public Task<Guid?> GetProviderIdByTokenHashAsync(string tokenHash, CancellationToken cancellationToken) =>
        context.ProviderInvitations
            .Where(i => i.TokenHash == tokenHash)
            .Select(i => (Guid?)i.ProviderId)
            .SingleOrDefaultAsync(cancellationToken);

    public Task<ProviderInvitation?> GetCurrentAsync(Guid providerId, CancellationToken cancellationToken) =>
        context.ProviderInvitations.SingleOrDefaultAsync(
            i => i.ProviderId == providerId && i.RevokedAtUtc == null, cancellationToken);

    public void Insert(ProviderInvitation invitation) => context.ProviderInvitations.Add(invitation);
}
