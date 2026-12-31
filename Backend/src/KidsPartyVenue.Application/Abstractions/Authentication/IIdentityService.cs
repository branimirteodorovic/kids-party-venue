using KidsPartyVenue.Domain;

namespace KidsPartyVenue.Application.Abstractions.Authentication;

public interface IIdentityService
{
    /// <summary>
    /// Creates the login account with the Parent role. Profile data lives in <c>UserProfile</c>. The email counts as
    /// confirmed only when the caller already knows that the user reads its mail.
    /// </summary>
    Task<Result> RegisterAsync(
        Guid userId, string email, string password, bool emailConfirmed, CancellationToken cancellationToken);

    /// <summary>
    /// Gives the user the ProviderMember role, keeping their other roles. A user who has it already is left as is. It
    /// saves at once, so the caller runs it inside its transaction.
    /// </summary>
    Task<Result> EnsureProviderMemberRoleAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>Fails when there is no such user or the email is already confirmed. Earlier tokens stay valid.</summary>
    Task<Result<EmailedToken>> CreateEmailConfirmationTokenAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>Returns the same error for an unknown user and any bad token. A valid token can be used again.</summary>
    Task<Result> ConfirmEmailAsync(Guid userId, string token, CancellationToken cancellationToken);

    /// <summary>
    /// Confirms the user's email if it is the address an invitation they used was sent to; otherwise changes nothing. It
    /// writes straight to the database, so the caller runs it inside its transaction, after other changes to the account.
    /// </summary>
    Task ConfirmInvitedEmailAsync(Guid userId, string invitedEmail, CancellationToken cancellationToken);

    Task<Guid?> FindUserIdAsync(string email, CancellationToken cancellationToken);

    /// <summary>Earlier tokens stay valid until the password changes.</summary>
    Task<Result<EmailedToken>> CreatePasswordResetTokenAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>
    /// Sets the password, revokes every refresh token of the user, ends a lockout and confirms the email address, because the
    /// token was sent to it. Returns the same error for an unknown user and any bad token. It saves at once, in several steps,
    /// so the caller runs it inside its transaction.
    /// </summary>
    Task<Result> ResetPasswordAsync(Guid userId, string token, string password, CancellationToken cancellationToken);

    Task<Result<AuthTokens>> LoginAsync(string email, string password, CancellationToken cancellationToken);
    Task<Result<AuthTokens>> RefreshAsync(string refreshToken, CancellationToken cancellationToken);
    Task<Result> LogoutAsync(string refreshToken, CancellationToken cancellationToken);
}
