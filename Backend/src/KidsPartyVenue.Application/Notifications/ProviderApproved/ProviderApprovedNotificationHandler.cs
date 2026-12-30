using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Notifications.ProviderApproved;

/// <summary>Stores a notification for every owner; <see cref="SendNotificationHandler"/> sends them one by one.</summary>
internal sealed class ProviderApprovedNotificationHandler(
    IProviderOwnerLookup ownerLookup,
    INotificationRepository notificationRepository,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider) : IDomainEventHandler<ProviderApprovedDomainEvent>
{
    public async Task Handle(ProviderApprovedDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        IReadOnlyList<ProviderOwner> owners = await ownerLookup.GetAsync(domainEvent.ProviderId, cancellationToken);

        foreach (ProviderOwner owner in owners)
        {
            NotificationText text = ProviderApprovedText.Create(owner.Language, owner.ProviderName);
            Result<Notification> result = Notification.Create(
                NotificationType.ProviderApproved,
                NotificationChannel.Email,
                owner.UserId,
                owner.Email,
                owner.Language,
                text.Subject,
                text.Body,
                dateTimeProvider.UtcNow);

            // Nobody is there to get the error, so it goes to the outbox message
            if (result.IsFailure)
            {
                throw new InvalidOperationException($"Creating a notification for {owner.UserId} failed: {result.Error.Code}");
            }

            notificationRepository.Insert(result.Value);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
