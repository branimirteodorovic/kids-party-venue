namespace KidsPartyVenue.Domain.Engagement;

public static class EngagementErrors
{
    public static readonly Error UnknownType = Error.Validation("Engagement.UnknownType", "The event type is not supported");
    public static readonly Error InvalidPosition = Error.Validation("Engagement.InvalidPosition", $"A search impression needs a position from 1 to {EngagementEvent.MaxPosition}, and other events have none");
}
