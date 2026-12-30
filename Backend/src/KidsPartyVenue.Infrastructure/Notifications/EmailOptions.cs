using System.ComponentModel.DataAnnotations;

namespace KidsPartyVenue.Infrastructure.Notifications;

public sealed class EmailOptions : IValidatableObject
{
    public const string SectionName = "Email";

    [Required] public string Host { get; init; } = string.Empty;
    [Range(1, 65535)] public int Port { get; init; }
    [EnumDataType(typeof(EmailSecurity))] public EmailSecurity Security { get; init; } = EmailSecurity.StartTls;

    /// <summary>Empty when the server needs no login.</summary>
    public string? UserName { get; init; }

    public string? Password { get; init; }
    [Required, EmailAddress] public string FromAddress { get; init; } = string.Empty;
    public string? FromName { get; init; }

    /// <summary>Gets the replies, because nobody reads the sender's address. Also shown in the emails.</summary>
    [Required, EmailAddress] public string SupportAddress { get; init; } = string.Empty;

    /// <summary>For one email in total, connecting included.</summary>
    [Range(1, 60)] public int TimeoutSeconds { get; init; } = 15;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (!string.IsNullOrEmpty(UserName) && string.IsNullOrEmpty(Password))
        {
            yield return new ValidationResult($"{nameof(Password)} is required with a {nameof(UserName)}.", [nameof(Password)]);
        }
    }
}
