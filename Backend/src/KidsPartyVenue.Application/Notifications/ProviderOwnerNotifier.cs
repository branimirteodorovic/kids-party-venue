using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;

namespace KidsPartyVenue.Application.Notifications;

internal sealed class ProviderOwnerNotifier(
    IProviderOwnerLookup ownerLookup,
    INotificationRepository notificationRepository,
    ISiteInfo siteInfo,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider) : IProviderOwnerNotifier
{
    public async Task NotifyAsync(
        Guid providerId,
        NotificationType type,
        Func<Language, string, NotificationText> createText,
        CancellationToken cancellationToken)
    {
        IReadOnlyList<ProviderOwner> owners = await ownerLookup.GetAsync(providerId, cancellationToken);

        foreach (ProviderOwner owner in owners)
        {
            NotificationText text = createText(owner.Language, owner.ProviderName);
            EmailContent content = EmailLayout.Create(
                owner.Language, text, siteInfo.GetPanelProfileUrl(owner.Language), siteInfo.SupportAddress);
            Result<Notification> result = Notification.Create(
                type,
                NotificationChannel.Email,
                owner.UserId,
                owner.Email,
                owner.Language,
                text.Subject,
                content.Body,
                content.HtmlBody,
                dateTimeProvider.UtcNow);

            // Nobody is there to get the error, so it goes to the outbox message
            if (result.IsFailure)
            {
                throw new InvalidOperationException($"Creating a notification for {owner.UserId} failed: {result.Error.Code}");
            }

            notificationRepository.Insert(result.Value);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
