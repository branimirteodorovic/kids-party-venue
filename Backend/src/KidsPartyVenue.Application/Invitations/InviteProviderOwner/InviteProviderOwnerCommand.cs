using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Invitations.InviteProviderOwner;

/// <summary>
/// Invites the owner of an unclaimed profile, and cancels the profile's earlier link. Without an email address the
/// response has the link, for the admin to send by hand.
/// </summary>
public sealed record InviteProviderOwnerCommand(Guid ProviderId, string? Email, Language Language)
    : ICommand<InviteProviderOwnerResponse>;
