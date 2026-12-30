using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;

namespace KidsPartyVenue.Application.Users.ResetPassword;

internal sealed class ResetPasswordCommandHandler(
    IIdentityService identityService,
    IUnitOfWork unitOfWork) : ICommandHandler<ResetPasswordCommand>
{
    public async Task<Result> Handle(ResetPasswordCommand command, CancellationToken cancellationToken)
    {
        // The new password and the end of the old sessions are saved together or not at all
        await using ITransaction transaction = await unitOfWork.BeginTransactionAsync(cancellationToken);

        Result result = await identityService.ResetPasswordAsync(
            command.UserId, command.Token, command.Password, cancellationToken);
        if (result.IsFailure)
        {
            return result;
        }

        await transaction.CommitAsync(cancellationToken);

        return Result.Success();
    }
}
