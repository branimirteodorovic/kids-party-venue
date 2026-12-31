using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Invitations;

/// <summary>A claim in progress: the link is used up, and the locked provider still waits for its owner.</summary>
internal sealed record InvitationClaim(ProviderInvitation Invitation, Provider Provider, DateTime ClaimedAtUtc);
