using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Invitations.ClaimProvider;

/// <summary>The logged-in user takes over the profile an invitation link belongs to.</summary>
public sealed record ClaimProviderCommand(string Token) : ICommand<ClaimProviderResponse>;
