using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Notifications.ProviderPendingChangesApproved;

internal sealed class ProviderPendingChangesApprovedNotificationHandler(IProviderOwnerNotifier ownerNotifier)
    : IDomainEventHandler<ProviderPendingChangesApprovedDomainEvent>
{
    public Task Handle(ProviderPendingChangesApprovedDomainEvent domainEvent, CancellationToken cancellationToken) =>
        ownerNotifier.NotifyAsync(
            domainEvent.ProviderId,
            NotificationType.ProviderPendingChangesApproved,
            ProviderPendingChangesApprovedText.Create,
            cancellationToken);
}
