using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Notifications.ProviderChangesRequested;

internal sealed class ProviderChangesRequestedNotificationHandler(IProviderOwnerNotifier ownerNotifier)
    : IDomainEventHandler<ProviderChangesRequestedDomainEvent>
{
    public Task Handle(ProviderChangesRequestedDomainEvent domainEvent, CancellationToken cancellationToken) =>
        ownerNotifier.NotifyAsync(
            domainEvent.ProviderId,
            NotificationType.ProviderChangesRequested,
            (language, providerName) => ProviderChangesRequestedText.Create(language, providerName, domainEvent.Notes),
            cancellationToken);
}
