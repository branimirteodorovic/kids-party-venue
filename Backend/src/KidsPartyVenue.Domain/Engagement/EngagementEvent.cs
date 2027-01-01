namespace KidsPartyVenue.Domain.Engagement;

/// <summary>
/// One time a parent saw a provider. It holds nothing that says who the parent was, or that connects it to another event.
/// </summary>
public sealed class EngagementEvent : Entity
{
    public const int MaxPosition = 10_000;

    private EngagementEvent()
    {
    }

    public Guid Id { get; private set; }

    public Guid ProviderId { get; private set; }

    public EngagementEventType Type { get; private set; }

    /// <summary>When the API received the event, a few seconds after it happened.</summary>
    public DateTime OccurredAtUtc { get; private set; }

    /// <summary>The place in the whole result list, from 1. Only a search impression has one.</summary>
    public int? Position { get; private set; }

    public static Result<EngagementEvent> Create(Guid providerId, EngagementEventType type, int? position, DateTime utcNow)
    {
        if (!Enum.IsDefined(type))
        {
            return Result.Failure<EngagementEvent>(EngagementErrors.UnknownType);
        }

        bool isPositionValid = type == EngagementEventType.SearchImpression
            ? position is >= 1 and <= MaxPosition
            : position is null;
        if (!isPositionValid)
        {
            return Result.Failure<EngagementEvent>(EngagementErrors.InvalidPosition);
        }

        return new EngagementEvent
        {
            Id = Guid.CreateVersion7(),
            ProviderId = providerId,
            Type = type,
            OccurredAtUtc = utcNow,
            Position = position
        };
    }
}
