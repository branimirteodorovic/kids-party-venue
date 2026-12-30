namespace KidsPartyVenue.Application.Notifications;

public interface IProviderOwnerLookup
{
    /// <summary>The provider's owners, or an empty list for an unclaimed profile.</summary>
    Task<IReadOnlyList<ProviderOwner>> GetAsync(Guid providerId, CancellationToken cancellationToken);
}
