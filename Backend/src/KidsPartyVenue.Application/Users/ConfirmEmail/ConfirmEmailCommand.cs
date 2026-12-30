using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Users.ConfirmEmail;

/// <summary>Confirms the address a link was sent to. The link is the proof, so no login is needed.</summary>
public sealed record ConfirmEmailCommand(Guid UserId, string Token) : ICommand;
