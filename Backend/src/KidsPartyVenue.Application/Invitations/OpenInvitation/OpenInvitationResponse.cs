namespace KidsPartyVenue.Application.Invitations.OpenInvitation;

/// <param name="Email">The address the invitation was sent to; null when it was sent by hand or no longer works.</param>
/// <param name="EmailHasAccount">Whether the owner should log in with <paramref name="Email"/> instead of creating an account.</param>
/// <param name="Profile">Null when the link no longer works.</param>
public sealed record OpenInvitationResponse(
    string ProviderName,
    OpenedInvitationStatus Status,
    DateTime ExpiresAtUtc,
    string? Email,
    bool EmailHasAccount,
    InvitedProfileResponse? Profile);
