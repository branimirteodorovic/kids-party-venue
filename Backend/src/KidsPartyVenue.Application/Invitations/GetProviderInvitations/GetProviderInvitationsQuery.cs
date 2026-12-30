using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Invitations.GetProviderInvitations;

/// <summary>Every invitation of one profile, newest first.</summary>
public sealed record GetProviderInvitationsQuery(Guid ProviderId) : IQuery<List<ProviderInvitationResponse>>;
