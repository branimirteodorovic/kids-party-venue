namespace KidsPartyVenue.Application.Notifications;

/// <summary>Rules for the emails that carry a link to an account: confirming the address and resetting the password.</summary>
public static class AccountEmailRules
{
    public const int LinkLifetimeHours = 24;

    /// <summary>
    /// Counted per kind of email. Anyone can enter another person's address, so these limit what that person gets.
    /// </summary>
    public const int MaxEmailsPerDay = 5;

    public static readonly TimeSpan MinInterval = TimeSpan.FromMinutes(2);

    /// <param name="sentToday">When the emails of the last 24 hours were created.</param>
    public static bool IsLimitReached(IReadOnlyList<DateTime> sentToday, DateTime utcNow) =>
        sentToday.Count >= MaxEmailsPerDay || sentToday.Any(createdAtUtc => createdAtUtc > utcNow - MinInterval);
}
