using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Users.ResendConfirmationEmail;

/// <summary>Sends the current user a new confirmation link.</summary>
public sealed record ResendConfirmationEmailCommand : ICommand;
