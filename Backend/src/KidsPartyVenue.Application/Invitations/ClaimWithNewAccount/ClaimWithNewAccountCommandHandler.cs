using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Abstractions.Localization;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Notifications.EmailConfirmation;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Users;

namespace KidsPartyVenue.Application.Invitations.ClaimWithNewAccount;

internal sealed class ClaimWithNewAccountCommandHandler(
    IInvitationClaimer invitationClaimer,
    IIdentityService identityService,
    IUserProfileRepository userProfileRepository,
    IEmailConfirmationNotifier emailConfirmationNotifier,
    ILanguageContext languageContext,
    IUnitOfWork unitOfWork) : ICommandHandler<ClaimWithNewAccountCommand, ClaimWithNewAccountResponse>
{
    public async Task<Result<ClaimWithNewAccountResponse>> Handle(
        ClaimWithNewAccountCommand command, CancellationToken cancellationToken)
    {
        // The account, the claim and the confirmation email are saved together or not at all
        await using ITransaction transaction = await unitOfWork.BeginTransactionAsync(cancellationToken);
        Result<InvitationClaim> claimResult = await invitationClaimer.StartAsync(command.Token, cancellationToken);
        if (claimResult.IsFailure)
        {
            return Result.Failure<ClaimWithNewAccountResponse>(claimResult.Error);
        }

        InvitationClaim claim = claimResult.Value;
        // The link was only ever sent to the invited address, so whoever has it reads that mailbox
        bool emailConfirmed = claim.Invitation.Email is not null;
        string? email = (claim.Invitation.Email ?? command.Email)?.Trim();
        if (string.IsNullOrEmpty(email))
        {
            return Result.Failure<ClaimWithNewAccountResponse>(InvitationErrors.EmailRequired);
        }

        var userId = Guid.CreateVersion7();
        Result<UserProfile> profileResult = UserProfile.Create(
            userId, command.FullName, command.PreferredLanguage ?? languageContext.Current, claim.ClaimedAtUtc);
        if (profileResult.IsFailure)
        {
            return Result.Failure<ClaimWithNewAccountResponse>(profileResult.Error);
        }

        Result registerResult = await identityService.RegisterAsync(
            userId, email, command.Password, emailConfirmed, cancellationToken);
        if (registerResult.IsFailure)
        {
            return Result.Failure<ClaimWithNewAccountResponse>(registerResult.Error);
        }

        userProfileRepository.Insert(profileResult.Value);

        Result ownerResult = await invitationClaimer.AssignOwnerAsync(claim, userId, cancellationToken);
        if (ownerResult.IsFailure)
        {
            return Result.Failure<ClaimWithNewAccountResponse>(ownerResult.Error);
        }

        if (!emailConfirmed)
        {
            Result emailResult = await emailConfirmationNotifier.AddAsync(
                userId, profileResult.Value.PreferredLanguage, cancellationToken);
            if (emailResult.IsFailure)
            {
                return Result.Failure<ClaimWithNewAccountResponse>(emailResult.Error);
            }
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        await invitationClaimer.ClearCacheAsync(claim, userId, cancellationToken);

        return new ClaimWithNewAccountResponse(claim.Provider.Id, email);
    }
}
