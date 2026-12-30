using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Domain.Notifications;

/// <summary>
/// One message to one recipient, already written in their language. The rows are also the log of what was sent.
/// </summary>
public sealed class Notification : Entity
{
    public const int AddressMaxLength = 256;
    public const int SubjectMaxLength = 300;

    private Notification()
    {
    }

    public Guid Id { get; private set; }

    public NotificationType Type { get; private set; }

    public NotificationChannel Channel { get; private set; }

    /// <summary>Null when the recipient has no account.</summary>
    public Guid? RecipientUserId { get; private set; }

    /// <summary>Where the channel sends it, as it was when the notification was created.</summary>
    public string Address { get; private set; } = string.Empty;

    public Language Language { get; private set; }

    public string Subject { get; private set; } = string.Empty;

    /// <summary>Plain text. Null once sent: it can hold private text that shouldn't stay in the log.</summary>
    public string? Body { get; private set; }

    /// <summary>The same content for channels that show HTML. Null when there is no such version, and once sent.</summary>
    public string? HtmlBody { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }

    public DateTime? SentAtUtc { get; private set; }

    public static Result<Notification> Create(
        NotificationType type,
        NotificationChannel channel,
        Guid? recipientUserId,
        string address,
        Language language,
        string subject,
        string body,
        string? htmlBody,
        DateTime createdAtUtc)
    {
        string trimmedAddress = address?.Trim() ?? string.Empty;
        // One line, whatever the names in it contain
        string singleLineSubject = string.Join(' ', (subject ?? string.Empty).Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

        if (trimmedAddress.Length == 0)
        {
            return Result.Failure<Notification>(NotificationErrors.AddressRequired);
        }

        if (trimmedAddress.Length > AddressMaxLength)
        {
            return Result.Failure<Notification>(NotificationErrors.AddressTooLong);
        }

        if (!Enum.IsDefined(language))
        {
            return Result.Failure<Notification>(LocalizationErrors.UnsupportedLanguage);
        }

        if (singleLineSubject.Length == 0)
        {
            return Result.Failure<Notification>(NotificationErrors.SubjectRequired);
        }

        if (singleLineSubject.Length > SubjectMaxLength)
        {
            return Result.Failure<Notification>(NotificationErrors.SubjectTooLong);
        }

        if (string.IsNullOrWhiteSpace(body))
        {
            return Result.Failure<Notification>(NotificationErrors.BodyRequired);
        }

        var notification = new Notification
        {
            Id = Guid.CreateVersion7(),
            Type = type,
            Channel = channel,
            RecipientUserId = recipientUserId,
            Address = trimmedAddress,
            Language = language,
            Subject = singleLineSubject,
            Body = body,
            HtmlBody = string.IsNullOrWhiteSpace(htmlBody) ? null : htmlBody,
            CreatedAtUtc = createdAtUtc
        };
        notification.Raise(new NotificationCreatedDomainEvent(notification.Id, createdAtUtc));

        return notification;
    }

    /// <summary>Records that the channel accepted it, and removes both versions of the body.</summary>
    public Result MarkSent(DateTime utcNow)
    {
        if (SentAtUtc is not null)
        {
            return Result.Failure(NotificationErrors.AlreadySent);
        }

        SentAtUtc = utcNow;
        Body = null;
        HtmlBody = null;

        return Result.Success();
    }
}
