namespace KidsPartyVenue.Application.Invitations.ClaimWithNewAccount;

/// <param name="Email">The address the owner logs in with.</param>
public sealed record ClaimWithNewAccountResponse(Guid ProviderId, string Email);
