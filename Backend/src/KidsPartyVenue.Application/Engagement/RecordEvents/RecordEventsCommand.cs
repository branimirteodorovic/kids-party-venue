using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Engagement.RecordEvents;

/// <summary>Records what a parent saw. Events for providers that parents can't see are skipped.</summary>
public sealed record RecordEventsCommand(IReadOnlyList<EngagementEventInput> Events) : ICommand
{
    public const int MaxEvents = 50;
}
