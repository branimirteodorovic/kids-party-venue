using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;

namespace KidsPartyVenue.Application.Notifications;

internal interface IProviderOwnerNotifier
{
    /// <summary>
    /// Stores and saves an email for every owner of the provider; <see cref="SendNotificationHandler"/> sends them one by one.
    /// </summary>
    /// <param name="createText">Gets the owner's language and the provider's name.</param>
    Task NotifyAsync(
        Guid providerId,
        NotificationType type,
        Func<Language, string, NotificationText> createText,
        CancellationToken cancellationToken);
}
