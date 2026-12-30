using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Notifications.EmailConfirmation;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Users;

namespace KidsPartyVenue.Application.Users.ResendConfirmationEmail;

internal sealed class ResendConfirmationEmailCommandHandler(
    IUserContext userContext,
    IUserProfileRepository userProfileRepository,
    INotificationRepository notificationRepository,
    IEmailConfirmationNotifier emailConfirmationNotifier,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider) : ICommandHandler<ResendConfirmationEmailCommand>
{
    public async Task<Result> Handle(ResendConfirmationEmailCommand command, CancellationToken cancellationToken)
    {
        // The lock makes parallel requests wait, so each one counts the emails of those before it
        await using ITransaction transaction = await unitOfWork.BeginTransactionAsync(cancellationToken);
        UserProfile? profile = await userProfileRepository.GetByIdWithLockAsync(userContext.UserId, cancellationToken);
        if (profile is null)
        {
            return Result.Failure(UserErrors.NotFound);
        }

        // Before the limit, so a confirmed user isn't told to try again later
        Result result = await emailConfirmationNotifier.AddAsync(profile.Id, profile.PreferredLanguage, cancellationToken);
        if (result.IsFailure)
        {
            return result;
        }

        DateTime utcNow = dateTimeProvider.UtcNow;
        IReadOnlyList<DateTime> sentToday = await notificationRepository.GetCreationTimesAsync(
            profile.Id, NotificationType.EmailConfirmation, utcNow.AddDays(-1), cancellationToken);
        if (sentToday.Count >= EmailConfirmationRules.MaxEmailsPerDay
            || sentToday.Any(createdAtUtc => createdAtUtc > utcNow - EmailConfirmationRules.MinInterval))
        {
            // The new email was only added, never saved
            return Result.Failure(UserErrors.ConfirmationEmailLimit);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return Result.Success();
    }
}
