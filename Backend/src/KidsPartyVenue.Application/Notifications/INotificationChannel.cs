using KidsPartyVenue.Domain.Notifications;

namespace KidsPartyVenue.Application.Notifications;

public interface INotificationChannel
{
    NotificationChannel Channel { get; }

    /// <summary>Returns once the message was accepted for delivery, and throws when it wasn't.</summary>
    Task SendAsync(NotificationMessage message, CancellationToken cancellationToken);
}
