using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Invitations.RevokeInvitation;

internal sealed class RevokeInvitationCommandHandler(
    IProviderRepository providerRepository,
    IProviderInvitationRepository invitationRepository,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider) : ICommandHandler<RevokeInvitationCommand>
{
    public async Task<Result> Handle(RevokeInvitationCommand command, CancellationToken cancellationToken)
    {
        // The same lock as inviting, so the invitation isn't replaced between the check and the save
        await using ITransaction transaction = await unitOfWork.BeginTransactionAsync(cancellationToken);
        Provider? provider = await providerRepository.GetByIdWithLockAsync(command.ProviderId, cancellationToken);
        if (provider is null)
        {
            return Result.Failure(InvitationErrors.NotFound);
        }

        ProviderInvitation? invitation = await invitationRepository.GetByIdAsync(command.InvitationId, cancellationToken);
        if (invitation is null || invitation.ProviderId != provider.Id)
        {
            return Result.Failure(InvitationErrors.NotFound);
        }

        Result result = invitation.Revoke(dateTimeProvider.UtcNow);
        if (result.IsFailure)
        {
            return result;
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return Result.Success();
    }
}
