using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Providers;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Invitations;

internal sealed class InvitationClaimer(
    IProviderInvitationRepository invitationRepository,
    IProviderRepository providerRepository,
    IInvitationTokenService tokenService,
    IIdentityService identityService,
    ICacheService cacheService,
    IDateTimeProvider dateTimeProvider) : IInvitationClaimer
{
    public async Task<Result<InvitationClaim>> StartAsync(string token, CancellationToken cancellationToken)
    {
        string tokenHash = tokenService.Hash(token);
        Guid? providerId = await invitationRepository.GetProviderIdByTokenHashAsync(tokenHash, cancellationToken);
        if (providerId is null)
        {
            return Result.Failure<InvitationClaim>(InvitationErrors.InvalidToken);
        }

        // The same lock as inviting and revoking. The invitation is loaded after it, so it shows what they just saved.
        Provider? provider = await providerRepository.GetByIdWithLockAsync(providerId.Value, cancellationToken);
        ProviderInvitation? invitation = await invitationRepository.GetByTokenHashAsync(tokenHash, cancellationToken);
        if (provider is null || invitation is null)
        {
            return Result.Failure<InvitationClaim>(InvitationErrors.InvalidToken);
        }

        DateTime utcNow = dateTimeProvider.UtcNow;
        Result result = invitation.Claim(utcNow);

        return result.IsFailure
            ? Result.Failure<InvitationClaim>(result.Error)
            : new InvitationClaim(invitation, provider, utcNow);
    }

    public async Task<Result> AssignOwnerAsync(InvitationClaim claim, Guid userId, CancellationToken cancellationToken)
    {
        Result result = claim.Provider.Claim(userId, claim.ClaimedAtUtc);

        return result.IsFailure ? result : await identityService.EnsureProviderMemberRoleAsync(userId, cancellationToken);
    }

    public async Task ClearCacheAsync(InvitationClaim claim, Guid userId, CancellationToken cancellationToken)
    {
        await cacheService.RemoveByTagAsync(ProviderMembershipCache.UserTag(userId), cancellationToken);
        // The public page says whether the profile is claimed
        await cacheService.RemoveByTagAsync(ProviderCache.Tag(claim.Provider.Id), cancellationToken);
    }
}
