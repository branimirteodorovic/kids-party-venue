namespace KidsPartyVenue.Application.Abstractions.Authentication;

/// <summary>A token that proves its holder reads the mail sent to the address.</summary>
public sealed record EmailConfirmationToken(string Email, string Token);
