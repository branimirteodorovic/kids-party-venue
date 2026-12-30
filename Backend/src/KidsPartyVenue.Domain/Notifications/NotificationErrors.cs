namespace KidsPartyVenue.Domain.Notifications;

public static class NotificationErrors
{
    public static readonly Error AddressRequired = Error.Validation("Notifications.AddressRequired", "Address is required");
    public static readonly Error AddressTooLong = Error.Validation("Notifications.AddressTooLong", $"Address can't be longer than {Notification.AddressMaxLength} characters");
    public static readonly Error SubjectRequired = Error.Validation("Notifications.SubjectRequired", "Subject is required");
    public static readonly Error SubjectTooLong = Error.Validation("Notifications.SubjectTooLong", $"Subject can't be longer than {Notification.SubjectMaxLength} characters");
    public static readonly Error BodyRequired = Error.Validation("Notifications.BodyRequired", "Body is required");
    public static readonly Error AlreadySent = Error.Conflict("Notifications.AlreadySent", "The notification was already sent");
}
