using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Application.Notifications.PasswordReset;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Users;

namespace KidsPartyVenue.Application.Users.ForgotPassword;

internal sealed class ForgotPasswordCommandHandler(
    IIdentityService identityService,
    IUserProfileRepository userProfileRepository,
    INotificationRepository notificationRepository,
    ISiteInfo siteInfo,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider) : ICommandHandler<ForgotPasswordCommand>
{
    public async Task<Result> Handle(ForgotPasswordCommand command, CancellationToken cancellationToken)
    {
        // An unknown address and a reached limit look like success, so the answer never tells whether an account exists
        Guid? userId = await identityService.FindUserIdAsync(command.Email, cancellationToken);
        if (userId is null)
        {
            return Result.Success();
        }

        // The lock makes parallel requests wait, so each one counts the emails of those before it
        await using ITransaction transaction = await unitOfWork.BeginTransactionAsync(cancellationToken);
        UserProfile? profile = await userProfileRepository.GetByIdWithLockAsync(userId.Value, cancellationToken);
        if (profile is null)
        {
            return Result.Success();
        }

        DateTime utcNow = dateTimeProvider.UtcNow;
        IReadOnlyList<DateTime> sentToday = await notificationRepository.GetCreationTimesAsync(
            profile.Id, NotificationType.PasswordReset, utcNow.AddDays(-1), cancellationToken);
        if (AccountEmailRules.IsLimitReached(sentToday, utcNow))
        {
            return Result.Success();
        }

        Result<EmailedToken> tokenResult = await identityService.CreatePasswordResetTokenAsync(profile.Id, cancellationToken);
        if (tokenResult.IsFailure)
        {
            return Result.Failure(tokenResult.Error);
        }

        Result<Notification> notificationResult = CreateNotification(
            profile.Id, profile.PreferredLanguage, tokenResult.Value, utcNow);
        if (notificationResult.IsFailure)
        {
            return Result.Failure(notificationResult.Error);
        }

        notificationRepository.Insert(notificationResult.Value);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return Result.Success();
    }

    private Result<Notification> CreateNotification(Guid userId, Language language, EmailedToken token, DateTime utcNow)
    {
        NotificationText text = PasswordResetText.Create(language);
        var link = new EmailLink(
            PasswordResetText.GetLinkLabel(language),
            siteInfo.GetPasswordResetUrl(language, userId, token.Token));
        EmailContent content = EmailLayout.Create(language, text, link, siteInfo.SupportAddress);

        return Notification.Create(
            NotificationType.PasswordReset,
            NotificationChannel.Email,
            userId,
            token.Email,
            language,
            text.Subject,
            content.Body,
            content.HtmlBody,
            utcNow);
    }
}
