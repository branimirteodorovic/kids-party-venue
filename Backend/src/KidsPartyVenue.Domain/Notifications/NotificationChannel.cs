namespace KidsPartyVenue.Domain.Notifications;

/// <summary>How a notification reaches its recipient. Stored as a string, so adding a channel needs no table change.</summary>
public enum NotificationChannel
{
    Email
}
