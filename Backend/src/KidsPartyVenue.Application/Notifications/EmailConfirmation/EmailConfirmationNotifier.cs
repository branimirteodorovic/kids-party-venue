using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;

namespace KidsPartyVenue.Application.Notifications.EmailConfirmation;

internal sealed class EmailConfirmationNotifier(
    IIdentityService identityService,
    INotificationRepository notificationRepository,
    ISiteInfo siteInfo,
    IDateTimeProvider dateTimeProvider) : IEmailConfirmationNotifier
{
    public async Task<Result> AddAsync(Guid userId, Language language, CancellationToken cancellationToken)
    {
        Result<EmailConfirmationToken> tokenResult = await identityService.CreateEmailConfirmationTokenAsync(userId, cancellationToken);
        if (tokenResult.IsFailure)
        {
            return Result.Failure(tokenResult.Error);
        }

        EmailConfirmationToken token = tokenResult.Value;
        NotificationText text = EmailConfirmationText.Create(language);
        var link = new EmailLink(
            EmailConfirmationText.GetLinkLabel(language),
            siteInfo.GetEmailConfirmationUrl(language, userId, token.Token));
        EmailContent content = EmailLayout.Create(language, text, link, siteInfo.SupportAddress);

        Result<Notification> result = Notification.Create(
            NotificationType.EmailConfirmation,
            NotificationChannel.Email,
            userId,
            token.Email,
            language,
            text.Subject,
            content.Body,
            content.HtmlBody,
            dateTimeProvider.UtcNow);
        if (result.IsFailure)
        {
            return Result.Failure(result.Error);
        }

        notificationRepository.Insert(result.Value);

        return Result.Success();
    }
}
