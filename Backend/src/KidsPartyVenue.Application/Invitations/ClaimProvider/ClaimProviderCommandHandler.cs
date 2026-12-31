using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;

namespace KidsPartyVenue.Application.Invitations.ClaimProvider;

internal sealed class ClaimProviderCommandHandler(
    IInvitationClaimer invitationClaimer,
    IIdentityService identityService,
    IUserContext userContext,
    IUnitOfWork unitOfWork) : ICommandHandler<ClaimProviderCommand, ClaimProviderResponse>
{
    public async Task<Result<ClaimProviderResponse>> Handle(ClaimProviderCommand command, CancellationToken cancellationToken)
    {
        Guid userId = userContext.UserId;

        await using ITransaction transaction = await unitOfWork.BeginTransactionAsync(cancellationToken);
        Result<InvitationClaim> claimResult = await invitationClaimer.StartAsync(command.Token, cancellationToken);
        if (claimResult.IsFailure)
        {
            return Result.Failure<ClaimProviderResponse>(claimResult.Error);
        }

        InvitationClaim claim = claimResult.Value;
        Result ownerResult = await invitationClaimer.AssignOwnerAsync(claim, userId, cancellationToken);
        if (ownerResult.IsFailure)
        {
            return Result.Failure<ClaimProviderResponse>(ownerResult.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);

        if (claim.Invitation.Email is not null)
        {
            // The link was only ever sent to that address, so its owner needs no second email
            await identityService.ConfirmInvitedEmailAsync(userId, claim.Invitation.Email, cancellationToken);
        }

        await transaction.CommitAsync(cancellationToken);
        await invitationClaimer.ClearCacheAsync(claim, userId, cancellationToken);

        return new ClaimProviderResponse(claim.Provider.Id);
    }
}
