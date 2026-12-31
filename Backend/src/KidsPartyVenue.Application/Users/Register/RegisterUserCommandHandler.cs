using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Abstractions.Localization;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Notifications.EmailConfirmation;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Users;

namespace KidsPartyVenue.Application.Users.Register;

internal sealed class RegisterUserCommandHandler(
    IIdentityService identityService,
    IUserProfileRepository userProfileRepository,
    IEmailConfirmationNotifier emailConfirmationNotifier,
    IUnitOfWork unitOfWork,
    ILanguageContext languageContext,
    IDateTimeProvider dateTimeProvider) : ICommandHandler<RegisterUserCommand, Guid>
{
    public async Task<Result<Guid>> Handle(RegisterUserCommand command, CancellationToken cancellationToken)
    {
        var userId = Guid.CreateVersion7();

        Result<UserProfile> profileResult = UserProfile.Create(
            userId,
            command.FullName,
            command.PreferredLanguage ?? languageContext.Current,
            dateTimeProvider.UtcNow);

        if (profileResult.IsFailure)
        {
            return Result.Failure<Guid>(profileResult.Error);
        }

        // The account, its role, the profile and the confirmation email are created together or not at all
        await using ITransaction transaction = await unitOfWork.BeginTransactionAsync(cancellationToken);

        Result registerResult = await identityService.RegisterAsync(
            userId, command.Email, command.Password, emailConfirmed: false, cancellationToken);
        if (registerResult.IsFailure)
        {
            return Result.Failure<Guid>(registerResult.Error);
        }

        userProfileRepository.Insert(profileResult.Value);

        Result emailResult = await emailConfirmationNotifier.AddAsync(
            userId, profileResult.Value.PreferredLanguage, cancellationToken);
        if (emailResult.IsFailure)
        {
            return Result.Failure<Guid>(emailResult.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);

        return userId;
    }
}
