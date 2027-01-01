using KidsPartyVenue.Domain.Engagement;
using KidsPartyVenue.Infrastructure.Database;

namespace KidsPartyVenue.Infrastructure.Engagement;

internal sealed class EngagementEventRepository(KidsPartyVenueDbContext context) : IEngagementEventRepository
{
    public void InsertRange(IReadOnlyCollection<EngagementEvent> events) => context.EngagementEvents.AddRange(events);
}
