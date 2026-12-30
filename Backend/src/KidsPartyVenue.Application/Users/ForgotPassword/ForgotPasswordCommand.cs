using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Users.ForgotPassword;

/// <summary>Emails a link for setting a new password. Succeeds for an unknown address too, without sending anything.</summary>
public sealed record ForgotPasswordCommand(string Email) : ICommand;
