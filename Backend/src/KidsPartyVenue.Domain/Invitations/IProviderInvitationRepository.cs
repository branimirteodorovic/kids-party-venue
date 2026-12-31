namespace KidsPartyVenue.Domain.Invitations;

public interface IProviderInvitationRepository
{
    Task<ProviderInvitation?> GetByIdAsync(Guid invitationId, CancellationToken cancellationToken);

    Task<ProviderInvitation?> GetByTokenHashAsync(string tokenHash, CancellationToken cancellationToken);

    /// <summary>Doesn't load the invitation, so a command can lock the provider before it reads the invitation.</summary>
    Task<Guid?> GetProviderIdByTokenHashAsync(string tokenHash, CancellationToken cancellationToken);

    /// <summary>The provider's only invitation that wasn't revoked or replaced; it may have expired.</summary>
    Task<ProviderInvitation?> GetCurrentAsync(Guid providerId, CancellationToken cancellationToken);

    void Insert(ProviderInvitation invitation);
}
