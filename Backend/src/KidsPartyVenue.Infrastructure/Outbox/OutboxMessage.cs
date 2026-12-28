namespace KidsPartyVenue.Infrastructure.Outbox;

/// <summary>
/// A domain event waiting to be handled, written by <see cref="OutboxInterceptor"/> in the same transaction as the
/// change that raised it.
/// </summary>
public sealed class OutboxMessage
{
    public const int TypeMaxLength = 200;

    public Guid Id { get; init; }

    /// <summary>The event record's name, for example <c>ProviderBlockedDomainEvent</c>.</summary>
    public string Type { get; init; } = string.Empty;

    /// <summary>The event as JSON; see <see cref="DomainEventSerializer"/>.</summary>
    public string Content { get; init; } = "{}";

    public DateTime OccurredAtUtc { get; init; }
}
