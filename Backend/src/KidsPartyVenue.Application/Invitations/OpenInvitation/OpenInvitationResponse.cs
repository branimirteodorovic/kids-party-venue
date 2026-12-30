namespace KidsPartyVenue.Application.Invitations.OpenInvitation;

public sealed record OpenInvitationResponse(string ProviderName, OpenedInvitationStatus Status, DateTime ExpiresAtUtc);
