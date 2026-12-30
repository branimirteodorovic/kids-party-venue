using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Notifications.ProviderRestored;

internal sealed class ProviderRestoredNotificationHandler(IProviderOwnerNotifier ownerNotifier)
    : IDomainEventHandler<ProviderRestoredDomainEvent>
{
    public Task Handle(ProviderRestoredDomainEvent domainEvent, CancellationToken cancellationToken) =>
        ownerNotifier.NotifyAsync(
            domainEvent.ProviderId,
            NotificationType.ProviderRestored,
            (language, providerName) => ProviderRestoredText.Create(language, providerName, domainEvent.WasBlocked),
            cancellationToken);
}
