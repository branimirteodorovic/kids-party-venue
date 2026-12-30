namespace KidsPartyVenue.Domain.Notifications;

/// <summary>What a notification is about. Stored as a string, so adding a type needs no table change.</summary>
public enum NotificationType
{
    ProviderApproved,
    ProviderChangesRequested,
    ProviderPendingChangesApproved,
    ProviderPendingChangesReturned,
    ProviderHidden,
    ProviderBlocked,
    ProviderRestored,
    EmailConfirmation,
    PasswordReset,
    ProviderInvitation
}
