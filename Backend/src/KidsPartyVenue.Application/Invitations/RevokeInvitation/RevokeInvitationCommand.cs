using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Invitations.RevokeInvitation;

/// <summary>Makes an invitation's link stop working at once.</summary>
public sealed record RevokeInvitationCommand(Guid ProviderId, Guid InvitationId) : ICommand;
