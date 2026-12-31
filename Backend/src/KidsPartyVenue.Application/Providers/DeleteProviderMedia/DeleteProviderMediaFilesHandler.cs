using KidsPartyVenue.Application.Abstractions.Storage;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.DeleteProviderMedia;

/// <summary>Deletes the files of a removed photo. A missing file is fine, so a retry can repeat all of them.</summary>
internal sealed class DeleteProviderMediaFilesHandler(IFileStorage fileStorage)
    : IDomainEventHandler<ProviderMediaRemovedDomainEvent>
{
    public async Task Handle(ProviderMediaRemovedDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        foreach (string key in ProviderMediaFiles.Keys(domainEvent.ProviderId, domainEvent.MediaId))
        {
            await fileStorage.DeleteAsync(key, cancellationToken);
        }
    }
}
