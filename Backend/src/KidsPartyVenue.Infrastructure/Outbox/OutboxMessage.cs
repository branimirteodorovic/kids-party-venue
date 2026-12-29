using System.Text;

namespace KidsPartyVenue.Infrastructure.Outbox;

/// <summary>
/// A domain event to be handled, written by <see cref="OutboxInterceptor"/> in the same transaction as the
/// change that raised it and handled by <see cref="OutboxProcessor"/>.
/// </summary>
public sealed class OutboxMessage
{
    public const int TypeMaxLength = 200;
    public const int LastErrorMaxLength = 2000;

    // The wait after the first failed attempt, the second, and so on. The attempt after the last wait is the final one.
    private static readonly TimeSpan[] RetryDelays =
    [
        TimeSpan.FromMinutes(1),
        TimeSpan.FromMinutes(5),
        TimeSpan.FromMinutes(30),
        TimeSpan.FromHours(2),
        TimeSpan.FromHours(12)
    ];

    public Guid Id { get; init; }

    /// <summary>The event record's name, for example <c>ProviderBlockedDomainEvent</c>.</summary>
    public string Type { get; init; } = string.Empty;

    /// <summary>The event as JSON; see <see cref="DomainEventSerializer"/>.</summary>
    public string Content { get; init; } = "{}";

    public DateTime OccurredAtUtc { get; init; }

    /// <summary>How many attempts have failed.</summary>
    public int Attempts { get; private set; }

    /// <summary>Null means the message is due now, unless it is processed or failed.</summary>
    public DateTime? NextAttemptAtUtc { get; private set; }

    public DateTime? ProcessedAtUtc { get; private set; }

    /// <summary>When the message was given up on. It stays in the table until someone deals with it.</summary>
    public DateTime? FailedAtUtc { get; private set; }

    public string? LastError { get; private set; }

    public void MarkProcessed(DateTime utcNow)
    {
        ProcessedAtUtc = utcNow;
        NextAttemptAtUtc = null;
    }

    /// <summary>Plans the next attempt, or gives up after the last one.</summary>
    public void RecordFailedAttempt(string error, DateTime utcNow)
    {
        if (Attempts >= RetryDelays.Length)
        {
            Fail(error, utcNow);
            return;
        }

        NextAttemptAtUtc = utcNow + RetryDelays[Attempts];
        Attempts++;
        LastError = ToStorableError(error);
    }

    /// <summary>Gives up at once, for a message that no retry can fix.</summary>
    public void Fail(string error, DateTime utcNow)
    {
        Attempts++;
        FailedAtUtc = utcNow;
        NextAttemptAtUtc = null;
        LastError = ToStorableError(error);
    }

    private static string ToStorableError(string error)
    {
        // An error that can't be saved would keep the message at the head of the queue. PostgreSQL rejects null characters,
        // and Npgsql rejects half of a surrogate pair, which the round trip through UTF-8 replaces.
        string text = Encoding.UTF8.GetString(Encoding.UTF8.GetBytes(error.Replace("\0", string.Empty)));
        if (text.Length <= LastErrorMaxLength)
        {
            return text;
        }

        // Don't cut a surrogate pair in half
        int length = char.IsHighSurrogate(text[LastErrorMaxLength - 1]) ? LastErrorMaxLength - 1 : LastErrorMaxLength;

        return text[..length];
    }
}
