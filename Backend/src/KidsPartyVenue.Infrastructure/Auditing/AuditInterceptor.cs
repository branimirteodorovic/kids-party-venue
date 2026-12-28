using System.Diagnostics;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Infrastructure.Authentication;
using KidsPartyVenue.Infrastructure.Database;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace KidsPartyVenue.Infrastructure.Auditing;

/// <summary>Adds an <see cref="AuditEntry"/> for every audited aggregate a save changes.</summary>
internal sealed class AuditInterceptor(IHttpContextAccessor httpContextAccessor, IDateTimeProvider dateTimeProvider)
    : SaveRowsInterceptor<AuditEntry>
{
    protected override IReadOnlyList<AuditEntry> CreateRows(DbContext context)
    {
        context.ChangeTracker.DetectChanges();
        IReadOnlyList<AuditChange> changes = AuditChangeBuilder.Build(context.ChangeTracker.Entries().ToList());
        if (changes.Count == 0)
        {
            return [];
        }

        HttpContext? httpContext = httpContextAccessor.HttpContext;
        Guid? userId = Guid.TryParse(httpContext?.User.FindFirst(CustomClaims.Sub)?.Value, out Guid id) ? id : null;
        string? traceId = Activity.Current?.TraceId.ToHexString() ?? httpContext?.TraceIdentifier;
        DateTime occurredAtUtc = dateTimeProvider.UtcNow;

        return changes
            .Select(change => new AuditEntry
            {
                Id = Guid.CreateVersion7(),
                OccurredAtUtc = occurredAtUtc,
                UserId = userId,
                EntityType = change.EntityType,
                EntityId = change.EntityId,
                Action = change.Action,
                Changes = change.Changes.ToJsonString(),
                TraceId = traceId
            })
            .ToList();
    }
}
