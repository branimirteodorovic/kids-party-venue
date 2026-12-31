namespace KidsPartyVenue.Application.Providers.UploadProviderMedia;

public interface IProviderMediaStateLookup
{
    /// <summary>
    /// Read without loading the provider, which would stay tracked and hide later changes from the locked load. Null
    /// when there is no such provider.
    /// </summary>
    Task<ProviderMediaState?> FindAsync(Guid providerId, CancellationToken cancellationToken);
}
