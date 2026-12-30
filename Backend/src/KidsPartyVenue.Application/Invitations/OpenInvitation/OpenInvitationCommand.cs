using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Invitations.OpenInvitation;

/// <summary>Records that an invitation link was opened, and returns what its page shows.</summary>
public sealed record OpenInvitationCommand(string Token) : ICommand<OpenInvitationResponse>;
