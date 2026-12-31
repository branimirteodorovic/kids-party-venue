using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Invitations.ClaimWithNewAccount;

/// <summary>Creates an account for the invited owner, who takes over the profile with it.</summary>
/// <param name="Email">Needed when the invitation was sent by hand, and ignored when it was emailed.</param>
/// <param name="PreferredLanguage">When null, the request language is used.</param>
public sealed record ClaimWithNewAccountCommand(
    string Token,
    string FullName,
    string Password,
    string? Email = null,
    Language? PreferredLanguage = null) : ICommand<ClaimWithNewAccountResponse>;
