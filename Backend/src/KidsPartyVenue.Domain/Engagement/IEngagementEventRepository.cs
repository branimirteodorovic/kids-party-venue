namespace KidsPartyVenue.Domain.Engagement;

public interface IEngagementEventRepository
{
    void InsertRange(IReadOnlyCollection<EngagementEvent> events);
}
