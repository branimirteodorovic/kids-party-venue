using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Notifications;

namespace KidsPartyVenue.Application.Notifications;

/// <summary>Sends one stored notification. Each has its own event, so a failure repeats only that one.</summary>
internal sealed class SendNotificationHandler(
    INotificationRepository notificationRepository,
    IEnumerable<INotificationChannel> channels,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider) : IDomainEventHandler<NotificationCreatedDomainEvent>
{
    public async Task Handle(NotificationCreatedDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        Notification? notification = await notificationRepository.GetByIdAsync(domainEvent.NotificationId, cancellationToken);

        // Without a body it was already sent; without a row the recipient's account is gone
        if (notification?.Body is not string body)
        {
            return;
        }

        INotificationChannel channel = channels.Single(c => c.Channel == notification.Channel);
        await channel.SendAsync(
            new NotificationMessage(notification.Id, notification.Address, notification.Subject, body, notification.HtmlBody),
            cancellationToken);

        Result result = notification.MarkSent(dateTimeProvider.UtcNow);
        if (result.IsFailure)
        {
            throw new InvalidOperationException($"Marking notification {notification.Id} as sent failed: {result.Error.Code}");
        }

        // It's sent, so a shutdown now shouldn't lose that and send it again
        await unitOfWork.SaveChangesAsync(CancellationToken.None);
    }
}
