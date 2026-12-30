namespace KidsPartyVenue.Infrastructure.Outbox;

/// <summary>
/// Records that a handler succeeded for a message, so a retry skips it. <see cref="OutboxProcessor"/> commits it together
/// with the handler's own changes.
/// </summary>
public sealed class HandledOutboxMessage
{
    public const int HandlerMaxLength = 200;

    public Guid OutboxMessageId { get; init; }

    /// <summary>The handler's class name. Renaming the class makes it run again for messages that are still waiting.</summary>
    public string Handler { get; init; } = string.Empty;

    public DateTime HandledAtUtc { get; init; }
}
