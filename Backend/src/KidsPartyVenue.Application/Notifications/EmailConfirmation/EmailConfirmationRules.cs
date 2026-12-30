namespace KidsPartyVenue.Application.Notifications.EmailConfirmation;

public static class EmailConfirmationRules
{
    public const int LinkLifetimeHours = 24;

    /// <summary>Someone can register with another person's address, so these limit what that person gets.</summary>
    public const int MaxEmailsPerDay = 5;

    public static readonly TimeSpan MinInterval = TimeSpan.FromMinutes(2);
}
