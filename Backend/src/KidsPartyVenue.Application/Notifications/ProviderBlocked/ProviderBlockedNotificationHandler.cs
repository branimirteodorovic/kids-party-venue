using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Notifications.ProviderBlocked;

internal sealed class ProviderBlockedNotificationHandler(IProviderOwnerNotifier ownerNotifier)
    : IDomainEventHandler<ProviderBlockedDomainEvent>
{
    public Task Handle(ProviderBlockedDomainEvent domainEvent, CancellationToken cancellationToken) =>
        ownerNotifier.NotifyAsync(
            domainEvent.ProviderId,
            NotificationType.ProviderBlocked,
            (language, providerName) => ProviderBlockedText.Create(language, providerName, domainEvent.Reason),
            cancellationToken);
}
