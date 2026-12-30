using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Notifications.ProviderPendingChangesReturned;

internal sealed class ProviderPendingChangesReturnedNotificationHandler(IProviderOwnerNotifier ownerNotifier)
    : IDomainEventHandler<ProviderPendingChangesReturnedDomainEvent>
{
    public Task Handle(ProviderPendingChangesReturnedDomainEvent domainEvent, CancellationToken cancellationToken) =>
        ownerNotifier.NotifyAsync(
            domainEvent.ProviderId,
            NotificationType.ProviderPendingChangesReturned,
            (language, providerName) => ProviderPendingChangesReturnedText.Create(language, providerName, domainEvent.Comment),
            cancellationToken);
}
