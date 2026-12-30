namespace KidsPartyVenue.Domain.Notifications;

public interface INotificationRepository
{
    Task<Notification?> GetByIdAsync(Guid notificationId, CancellationToken cancellationToken);

    /// <summary>When the user's notifications of this type were created, sent or not.</summary>
    Task<IReadOnlyList<DateTime>> GetCreationTimesAsync(
        Guid recipientUserId, NotificationType type, DateTime sinceUtc, CancellationToken cancellationToken);

    void Insert(Notification notification);
}
