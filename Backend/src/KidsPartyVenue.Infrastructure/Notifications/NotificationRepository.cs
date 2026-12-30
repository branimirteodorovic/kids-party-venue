using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Infrastructure.Database;
using Microsoft.EntityFrameworkCore;

namespace KidsPartyVenue.Infrastructure.Notifications;

internal sealed class NotificationRepository(KidsPartyVenueDbContext context) : INotificationRepository
{
    public Task<Notification?> GetByIdAsync(Guid notificationId, CancellationToken cancellationToken) =>
        context.Notifications.SingleOrDefaultAsync(n => n.Id == notificationId, cancellationToken);

    public void Insert(Notification notification) => context.Notifications.Add(notification);
}
