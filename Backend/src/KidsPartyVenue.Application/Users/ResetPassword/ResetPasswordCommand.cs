using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Users.ResetPassword;

/// <summary>Sets a new password with the token from an emailed link, and ends every session of the user.</summary>
public sealed record ResetPasswordCommand(Guid UserId, string Token, string Password) : ICommand;
