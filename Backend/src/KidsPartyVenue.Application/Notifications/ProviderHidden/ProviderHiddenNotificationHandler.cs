using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Notifications.ProviderHidden;

internal sealed class ProviderHiddenNotificationHandler(IProviderOwnerNotifier ownerNotifier)
    : IDomainEventHandler<ProviderHiddenDomainEvent>
{
    public Task Handle(ProviderHiddenDomainEvent domainEvent, CancellationToken cancellationToken) =>
        ownerNotifier.NotifyAsync(
            domainEvent.ProviderId,
            NotificationType.ProviderHidden,
            (language, providerName) => ProviderHiddenText.Create(language, providerName, domainEvent.Reason),
            cancellationToken);
}
