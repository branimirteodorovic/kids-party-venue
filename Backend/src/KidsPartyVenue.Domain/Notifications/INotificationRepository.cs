namespace KidsPartyVenue.Domain.Notifications;

public interface INotificationRepository
{
    Task<Notification?> GetByIdAsync(Guid notificationId, CancellationToken cancellationToken);

    void Insert(Notification notification);
}
