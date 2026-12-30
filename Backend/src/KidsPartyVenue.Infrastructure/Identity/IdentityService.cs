using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Users;
using KidsPartyVenue.Infrastructure.Authentication;
using KidsPartyVenue.Infrastructure.Database;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System.Buffers.Text;
using System.Security.Cryptography;
using System.Text;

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
    public async Task<Result> RegisterAsync(Guid userId, string email, string password, CancellationToken cancellationToken)
    {
        var user = new User
        {
            Id = userId,
            Email = email.Trim(),
            UserName = email.Trim(),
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

    public async Task<Result<EmailConfirmationToken>> CreateEmailConfirmationTokenAsync(Guid userId, CancellationToken cancellationToken)
    {
        User? user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return Result.Failure<EmailConfirmationToken>(UserErrors.NotFound);
        }

        if (user.EmailConfirmed)
        {
            return Result.Failure<EmailConfirmationToken>(UserErrors.EmailAlreadyConfirmed);
        }

        string token = await userManager.GenerateEmailConfirmationTokenAsync(user);

        // Identity's token is Base64, whose + and / are easily damaged in a link
        return new EmailConfirmationToken(user.Email!, Base64Url.EncodeToString(Convert.FromBase64String(token)));
    }

    public async Task<Result> ConfirmEmailAsync(Guid userId, string token, CancellationToken cancellationToken)
    {
        User? user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null || !Base64Url.IsValid(token))
        {
            return Result.Failure(UserErrors.InvalidConfirmationToken);
        }

        IdentityResult result = await userManager.ConfirmEmailAsync(user, Convert.ToBase64String(Base64Url.DecodeFromChars(token)));
        if (result.Succeeded)
        {
            return Result.Success();
        }

        // The page can send the same token twice at once. The token was fine then, and the other request confirmed the email.
        bool confirmedMeanwhile = result.Errors.Any(e => e.Code == nameof(IdentityErrorDescriber.ConcurrencyFailure))
            && await dbContext.Users.AsNoTracking().AnyAsync(u => u.Id == userId && u.EmailConfirmed, cancellationToken);

        return confirmedMeanwhile ? Result.Success() : Result.Failure(UserErrors.InvalidConfirmationToken);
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
        await dbContext.SaveChangesAsync(cancellationToken);

        return Result.Success(new AuthTokens(accessToken, accessTokenExpiresAtUtc, rawToken, refreshToken.ExpiresAtUtc));
    }

    public async Task<Result> LogoutAsync(string refreshToken, CancellationToken cancellationToken)
    {
        string hash = Hash(refreshToken);

        Guid? familyId = await dbContext.RefreshTokens
            .Where(t => t.TokenHash == hash)
            .Select(t => (Guid?)t.FamilyId)
            .SingleOrDefaultAsync(cancellationToken);

        if (familyId is not null)
        {
            await RevokeFamilyAsync(familyId.Value, dateTimeProvider.UtcNow, cancellationToken);
        }

        // Logout is idempotent: an unknown or already revoked token still ends the session
        return Result.Success();
    }

    public async Task<Result<AuthTokens>> RefreshAsync(string refreshToken, CancellationToken cancellationToken)
    {
        DateTime nowUtc = dateTimeProvider.UtcNow;
        string hash = Hash(refreshToken);

        RefreshToken? current = await dbContext.RefreshTokens
            .SingleOrDefaultAsync(t => t.TokenHash == hash, cancellationToken);

        if (current is null)
        {
            return Result.Failure<AuthTokens>(UserErrors.InvalidRefreshToken);
        }

        if (current.RevokedAtUtc is not null)
        {
            // An old token was presented again: theft or a client bug, so end the whole family
            int revokedCount = await RevokeFamilyAsync(current.FamilyId, nowUtc, cancellationToken);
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
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            // Another request rotated the same token at the same moment
            logger.LogWarning(ex, "Refresh token {TokenId} was rotated concurrently", current.Id);
            return Result.Failure<AuthTokens>(UserErrors.InvalidRefreshToken);
        }

        (string accessToken, DateTime accessTokenExpiresAtUtc) = tokenProvider.CreateAccessToken(user);

        return Result.Success(new AuthTokens(accessToken, accessTokenExpiresAtUtc, rawToken, next.ExpiresAtUtc));
    }

    private static Error MapCreateUserErrors(IEnumerable<IdentityError> identityErrors)
    {
        IdentityError[] errors = [.. identityErrors];

        if (errors.Any(e => e.Code is nameof(IdentityErrorDescriber.DuplicateEmail)
                                   or nameof(IdentityErrorDescriber.DuplicateUserName)))
        {
            return UserErrors.EmailTaken;
        }

        return new ValidationError([.. errors.Select(e => Error.Problem($"Users.{e.Code}", e.Description))]);
    }

    private Task<int> RevokeFamilyAsync(Guid familyId, DateTime nowUtc, CancellationToken cancellationToken) =>
        dbContext.RefreshTokens
            .Where(t => t.FamilyId == familyId && t.RevokedAtUtc == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAtUtc, nowUtc), cancellationToken);

    private (string RawToken, RefreshToken Token) CreateRefreshToken(Guid userId, Guid familyId, DateTime nowUtc)
    {
        string rawToken = Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(32));

        var token = new RefreshToken
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            FamilyId = familyId,
            TokenHash = Hash(rawToken),
            CreatedAtUtc = nowUtc,
            ExpiresAtUtc = nowUtc.AddDays(jwtOptions.Value.RefreshTokenLifetimeDays)
        };

        return (rawToken, token);
    }

    private static string Hash(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
