using KidsPartyVenue.Domain.Engagement;

namespace KidsPartyVenue.Application.Engagement.RecordEvents;

public sealed record EngagementEventInput(EngagementEventType Type, Guid ProviderId, int? Position);
