using KidsPartyVenue.Domain;

namespace KidsPartyVenue.Application.Invitations;

/// <summary>What claiming with a new and with an existing account share. Both steps run in the caller's transaction.</summary>
internal interface IInvitationClaimer
{
    /// <summary>Locks the invited provider and uses up the link, or says why it doesn't work.</summary>
    Task<Result<InvitationClaim>> StartAsync(string token, CancellationToken cancellationToken);

    /// <summary>Makes the user, who must exist by now, the owner of the provider. The caller saves.</summary>
    Task<Result> AssignOwnerAsync(InvitationClaim claim, Guid userId, CancellationToken cancellationToken);

    /// <summary>Drops what is cached about the owner and the provider; called after the commit.</summary>
    Task ClearCacheAsync(InvitationClaim claim, Guid userId, CancellationToken cancellationToken);
}
