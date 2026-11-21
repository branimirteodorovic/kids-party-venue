using System.Text.Json.Nodes;

namespace KidsPartyVenue.Infrastructure.Auditing;

/// <summary>What one save changed in one aggregate root, before it becomes an <see cref="AuditEntry"/>.</summary>
internal sealed record AuditChange(string EntityType, Guid EntityId, AuditAction Action, JsonObject Changes);
