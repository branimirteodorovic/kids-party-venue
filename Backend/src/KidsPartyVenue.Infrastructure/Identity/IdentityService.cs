using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Users;
using KidsPartyVenue.Infrastructure.Authentication;
using KidsPartyVenue.Infrastructure.Database;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System.Buffers.Text;

namespace KidsPartyVenue.Infrastructure.Identity;

internal sealed class IdentityService(
    IDateTimeProvider dateTimeProvider,
    UserManager<User> userManager,
    SignInManager<User> signInManager,
    TokenProvider tokenProvider,
    IOptions<JwtOptions> jwtOptions,
    KidsPartyVenueDbContext dbContext,
    ILogger<IdentityService> logger) : IIdentityService
{
    public async Task<Result> RegisterAsync(
        Guid userId, string email, string password, bool emailConfirmed, CancellationToken cancellationToken)
    {
        var user = new User
        {
            Id = userId,
            Email = email.Trim(),
            UserName = email.Trim(),
            EmailConfirmed = emailConfirmed,
            CreatedAtUtc = dateTimeProvider.UtcNow
        };

        IdentityResult createUserResult = await userManager.CreateAsync(user, password);
        if (!createUserResult.Succeeded)
        {
            return Result.Failure(MapCreateUserErrors(createUserResult.Errors));
        }

        // Runs inside the caller's transaction, so a failure here leaves no user behind
        IdentityResult roleResult = await userManager.AddToRoleAsync(user, Role.Parent);
        if (!roleResult.Succeeded)
        {
            logger.LogError(
                "Assigning role {Role} to {UserId} failed: {Errors}",
                Role.Parent,
                user.Id,
                roleResult.Errors.Select(e => e.Code));

            return Result.Failure(UserErrors.RoleAssignmentFailed);
        }

        return Result.Success();
    }

    public async Task<Result> EnsureProviderMemberRoleAsync(Guid userId, CancellationToken cancellationToken)
    {
        User? user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return Result.Failure(UserErrors.NotFound);
        }

        if (await userManager.IsInRoleAsync(user, Role.ProviderMember))
        {
            return Result.Success();
        }

        IdentityResult roleResult = await userManager.AddToRoleAsync(user, Role.ProviderMember);
        if (!roleResult.Succeeded)
        {
            logger.LogError(
                "Assigning role {Role} to {UserId} failed: {Errors}",
                Role.ProviderMember,
                user.Id,
                roleResult.Errors.Select(e => e.Code));

            return Result.Failure(UserErrors.RoleAssignmentFailed);
        }

        return Result.Success();
    }

    public async Task<Result<EmailedToken>> CreateEmailConfirmationTokenAsync(Guid userId, CancellationToken cancellationToken)
    {
        User? user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return Result.Failure<EmailedToken>(UserErrors.NotFound);
        }

        if (user.EmailConfirmed)
        {
            return Result.Failure<EmailedToken>(UserErrors.EmailAlreadyConfirmed);
        }

        string token = await userManager.GenerateEmailConfirmationTokenAsync(user);

        return new EmailedToken(user.Email!, ToLinkToken(token));
    }

    public async Task<Result> ConfirmEmailAsync(Guid userId, string token, CancellationToken cancellationToken)
    {
        User? user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null || !Base64Url.IsValid(token))
        {
            return Result.Failure(UserErrors.InvalidConfirmationToken);
        }

        IdentityResult result = await userManager.ConfirmEmailAsync(user, FromLinkToken(token));
        if (result.Succeeded)
        {
            return Result.Success();
        }

        // The page can send the same token twice at once. The token was fine then, and the other request confirmed the email.
        bool confirmedMeanwhile = result.Errors.Any(e => e.Code == nameof(IdentityErrorDescriber.ConcurrencyFailure))
            && await dbContext.Users.AsNoTracking().AnyAsync(u => u.Id == userId && u.EmailConfirmed, cancellationToken);

        return confirmedMeanwhile ? Result.Success() : Result.Failure(UserErrors.InvalidConfirmationToken);
    }

    public async Task ConfirmInvitedEmailAsync(Guid userId, string invitedEmail, CancellationToken cancellationToken)
    {
        string? normalizedEmail = userManager.NormalizeEmail(invitedEmail.Trim());
        // The new stamp makes a request that loaded the user earlier fail instead of undoing the confirmation
        string concurrencyStamp = Guid.NewGuid().ToString();
        await dbContext.Users
            .Where(u => u.Id == userId && u.NormalizedEmail == normalizedEmail && !u.EmailConfirmed)
            .ExecuteUpdateAsync(
                s => s
                    .SetProperty(u => u.EmailConfirmed, true)
                    .SetProperty(u => u.ConcurrencyStamp, concurrencyStamp),
                cancellationToken);
    }

    public async Task<Guid?> FindUserIdAsync(string email, CancellationToken cancellationToken)
    {
        User? user = await userManager.FindByEmailAsync(email.Trim());

        return user?.Id;
    }

    public async Task<Result<EmailedToken>> CreatePasswordResetTokenAsync(Guid userId, CancellationToken cancellationToken)
    {
        User? user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return Result.Failure<EmailedToken>(UserErrors.NotFound);
        }

        string token = await userManager.GeneratePasswordResetTokenAsync(user);

        return new EmailedToken(user.Email!, ToLinkToken(token));
    }

    public async Task<Result> ResetPasswordAsync(Guid userId, string token, string password, CancellationToken cancellationToken)
    {
        if (!Base64Url.IsValid(token))
        {
            return Result.Failure(UserErrors.InvalidPasswordResetToken);
        }

        // Waits for logins and refreshes that are saving a session, so the sessions revoked below include theirs
        List<User> users = await dbContext.Users
            .FromSql($"SELECT * FROM identity.users WHERE id = {userId} FOR NO KEY UPDATE")
            .ToListAsync(cancellationToken);
        User? user = users.SingleOrDefault();
        if (user is null)
        {
            return Result.Failure(UserErrors.InvalidPasswordResetToken);
        }

        // Saved together with the password, and only if the token and the password are valid
        user.EmailConfirmed = true;
        user.LockoutEnd = null;
        user.AccessFailedCount = 0;

        IdentityResult result = await userManager.ResetPasswordAsync(user, FromLinkToken(token), password);
        if (!result.Succeeded)
        {
            return Result.Failure(result.Errors.Any(e => e.Code == nameof(IdentityErrorDescriber.InvalidToken))
                ? UserErrors.InvalidPasswordResetToken
                : ToValidationError(result.Errors));
        }

        DateTime nowUtc = dateTimeProvider.UtcNow;
        await dbContext.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAtUtc == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAtUtc, nowUtc), cancellationToken);

        return Result.Success();
    }

    public async Task<Result<AuthTokens>> LoginAsync(string email, string password, CancellationToken cancellationToken)
    {
        User? user = await userManager.FindByEmailAsync(email.Trim());
        if (user is null)
        {
            return Result.Failure<AuthTokens>(UserErrors.InvalidCredentials);
        }

        SignInResult signIn = await signInManager.CheckPasswordSignInAsync(user, password, lockoutOnFailure: true);
        if (signIn.IsLockedOut)
        {
            return Result.Failure<AuthTokens>(UserErrors.LockedOut);
        }

        if (!signIn.Succeeded)
        {
            return Result.Failure<AuthTokens>(UserErrors.InvalidCredentials);
        }

        (string accessToken, DateTime accessTokenExpiresAtUtc) = tokenProvider.CreateAccessToken(user);
        (string rawToken, RefreshToken refreshToken) = CreateRefreshToken(user.Id, Guid.CreateVersion7(), dateTimeProvider.UtcNow);

        dbContext.RefreshTokens.Add(refreshToken);
        if (!await TrySaveSessionAsync(user, cancellationToken))
        {
            return Result.Failure<AuthTokens>(UserErrors.InvalidCredentials);
        }

        return Result.Success(new AuthTokens(accessToken, accessTokenExpiresAtUtc, rawToken, refreshToken.ExpiresAtUtc));
    }

    public async Task<Result> LogoutAsync(string refreshToken, CancellationToken cancellationToken)
    {
        string hash = SecretToken.Hash(refreshToken);

        RefreshToken? token = await dbContext.RefreshTokens
            .AsNoTracking()
            .SingleOrDefaultAsync(t => t.TokenHash == hash, cancellationToken);

        if (token is not null)
        {
            await RevokeFamilyAsync(token, dateTimeProvider.UtcNow, cancellationToken);
        }

        // Logout is idempotent: an unknown or already revoked token still ends the session
        return Result.Success();
    }

    public async Task<Result<AuthTokens>> RefreshAsync(string refreshToken, CancellationToken cancellationToken)
    {
        DateTime nowUtc = dateTimeProvider.UtcNow;
        string hash = SecretToken.Hash(refreshToken);

        RefreshToken? current = await dbContext.RefreshTokens
            .SingleOrDefaultAsync(t => t.TokenHash == hash, cancellationToken);

        if (current is null)
        {
            return Result.Failure<AuthTokens>(UserErrors.InvalidRefreshToken);
        }

        if (current.RevokedAtUtc is not null)
        {
            // An old token was presented again: theft or a client bug, so end the whole family
            int revokedCount = await RevokeFamilyAsync(current, nowUtc, cancellationToken);
            if (revokedCount > 0)
            {
                logger.LogWarning("Refresh token reuse detected for {UserId} in family {FamilyId}", current.UserId, current.FamilyId);
            }

            return Result.Failure<AuthTokens>(UserErrors.InvalidRefreshToken);
        }

        if (current.ExpiresAtUtc <= nowUtc)
        {
            return Result.Failure<AuthTokens>(UserErrors.InvalidRefreshToken);
        }

        User? user = await userManager.FindByIdAsync(current.UserId.ToString());
        if (user is null || await userManager.IsLockedOutAsync(user))
        {
            return Result.Failure<AuthTokens>(UserErrors.InvalidRefreshToken);
        }

        (string rawToken, RefreshToken next) = CreateRefreshToken(user.Id, current.FamilyId, nowUtc);

        current.RevokedAtUtc = nowUtc;
        current.ReplacedByTokenId = next.Id;
        dbContext.RefreshTokens.Add(next);

        try
        {
            if (!await TrySaveSessionAsync(user, cancellationToken))
            {
                return Result.Failure<AuthTokens>(UserErrors.InvalidRefreshToken);
            }
        }
        catch (DbUpdateConcurrencyException ex)
        {
            // Another request rotated the same token at the same moment, or a logout or password reset revoked it
            logger.LogWarning(ex, "Refresh token {TokenId} was rotated or revoked concurrently", current.Id);
            return Result.Failure<AuthTokens>(UserErrors.InvalidRefreshToken);
        }

        (string accessToken, DateTime accessTokenExpiresAtUtc) = tokenProvider.CreateAccessToken(user);

        return Result.Success(new AuthTokens(accessToken, accessTokenExpiresAtUtc, rawToken, next.ExpiresAtUtc));
    }

    /// <summary>
    /// Saves the refresh token that was added. Returns false, saving nothing, when the password was reset after the user was
    /// read: the lock makes a new session and a reset or logout wait for each other. A reset that finished before the user was read has
    /// changed the row of the token being refreshed, so that save throws <see cref="DbUpdateConcurrencyException"/>.
    /// </summary>
    private async Task<bool> TrySaveSessionAsync(User user, CancellationToken cancellationToken)
    {
        await using IDbContextTransaction transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        List<string?> securityStamps = await dbContext.Database
            .SqlQuery<string?>($"SELECT security_stamp FROM identity.users WHERE id = {user.Id} FOR SHARE")
            .ToListAsync(cancellationToken);
        if (securityStamps.SingleOrDefault() != user.SecurityStamp)
        {
            return false;
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return true;
    }

    private static Error MapCreateUserErrors(IEnumerable<IdentityError> identityErrors)
    {
        IdentityError[] errors = [.. identityErrors];

        if (errors.Any(e => e.Code is nameof(IdentityErrorDescriber.DuplicateEmail)
                                   or nameof(IdentityErrorDescriber.DuplicateUserName)))
        {
            return UserErrors.EmailTaken;
        }

        return ToValidationError(errors);
    }

    private static ValidationError ToValidationError(IEnumerable<IdentityError> errors) =>
        new([.. errors.Select(e => Error.Problem($"Users.{e.Code}", e.Description))]);

    // Identity's tokens are Base64, whose + and / are easily damaged in a link
    private static string ToLinkToken(string token) => Base64Url.EncodeToString(Convert.FromBase64String(token));

    private static string FromLinkToken(string token) => Convert.ToBase64String(Base64Url.DecodeFromChars(token));

    /// <summary>Ends the session the token belongs to, and returns how many tokens were still active.</summary>
    private async Task<int> RevokeFamilyAsync(RefreshToken token, DateTime nowUtc, CancellationToken cancellationToken)
    {
        await using IDbContextTransaction transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        // Waits for a refresh that is saving the family's next token, so that token is revoked too
        await dbContext.Database.ExecuteSqlAsync(
            $"SELECT 1 FROM identity.users WHERE id = {token.UserId} FOR NO KEY UPDATE", cancellationToken);
        int revokedCount = await dbContext.RefreshTokens
            .Where(t => t.FamilyId == token.FamilyId && t.RevokedAtUtc == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAtUtc, nowUtc), cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return revokedCount;
    }

    private (string RawToken, RefreshToken Token) CreateRefreshToken(Guid userId, Guid familyId, DateTime nowUtc)
    {
        string rawToken = SecretToken.Create();

        var token = new RefreshToken
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            FamilyId = familyId,
            TokenHash = SecretToken.Hash(rawToken),
            CreatedAtUtc = nowUtc,
            ExpiresAtUtc = nowUtc.AddDays(jwtOptions.Value.RefreshTokenLifetimeDays)
        };

        return (rawToken, token);
    }
}
