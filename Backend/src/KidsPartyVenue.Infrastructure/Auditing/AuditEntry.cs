namespace KidsPartyVenue.Infrastructure.Auditing;

/// <summary>
/// What one save changed in one audited aggregate, written by <see cref="AuditInterceptor"/> in the same transaction.
/// Entries are only ever added.
/// </summary>
public sealed class AuditEntry
{
    public const int EntityTypeMaxLength = 100;
    public const int TraceIdMaxLength = 64;

    public Guid Id { get; init; }

    public DateTime OccurredAtUtc { get; init; }

    /// <summary>The user of the request; <c>null</c> for saves outside one (jobs, the development seeder).</summary>
    public Guid? UserId { get; init; }

    /// <summary>The aggregate root's CLR name, for example <c>Provider</c>.</summary>
    public string EntityType { get; init; } = string.Empty;

    public Guid EntityId { get; init; }

    public AuditAction Action { get; init; }

    /// <summary>A JSON object keyed by camelCase property path; see <see cref="AuditChangeBuilder"/>.</summary>
    public string Changes { get; init; } = "{}";

    public string? TraceId { get; init; }
}
