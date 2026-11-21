using System.Diagnostics;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Infrastructure.Authentication;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace KidsPartyVenue.Infrastructure.Auditing;

/// <summary>
/// Adds an <see cref="AuditEntry"/> for every audited aggregate a save changes, so the entries commit or roll back with
/// the change. Scoped like the context it belongs to.
/// </summary>
internal sealed class AuditInterceptor(IHttpContextAccessor httpContextAccessor, IDateTimeProvider dateTimeProvider)
    : SaveChangesInterceptor
{
    private readonly List<AuditEntry> _pending = [];

    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData, InterceptionResult<int> result)
    {
        AddEntries(eventData.Context);

        return result;
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData,
        InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        AddEntries(eventData.Context);

        return ValueTask.FromResult(result);
    }

    public override int SavedChanges(SaveChangesCompletedEventData eventData, int result)
    {
        _pending.Clear();

        return result;
    }

    public override ValueTask<int> SavedChangesAsync(
        SaveChangesCompletedEventData eventData,
        int result,
        CancellationToken cancellationToken = default)
    {
        _pending.Clear();

        return ValueTask.FromResult(result);
    }

    // EF reports a concurrency conflict here instead of through SaveChangesFailed
    public override InterceptionResult ThrowingConcurrencyException(
        ConcurrencyExceptionEventData eventData,
        InterceptionResult result)
    {
        Discard(eventData.Context);

        return result;
    }

    public override ValueTask<InterceptionResult> ThrowingConcurrencyExceptionAsync(
        ConcurrencyExceptionEventData eventData,
        InterceptionResult result,
        CancellationToken cancellationToken = default)
    {
        Discard(eventData.Context);

        return ValueTask.FromResult(result);
    }

    public override void SaveChangesFailed(DbContextErrorEventData eventData) => Discard(eventData.Context);

    public override Task SaveChangesFailedAsync(DbContextErrorEventData eventData, CancellationToken cancellationToken = default)
    {
        Discard(eventData.Context);

        return Task.CompletedTask;
    }

    public override void SaveChangesCanceled(DbContextEventData eventData) => Discard(eventData.Context);

    public override Task SaveChangesCanceledAsync(DbContextEventData eventData, CancellationToken cancellationToken = default)
    {
        Discard(eventData.Context);

        return Task.CompletedTask;
    }

    private void AddEntries(DbContext? context)
    {
        if (context is null)
        {
            return;
        }

        context.ChangeTracker.DetectChanges();
        IReadOnlyList<AuditChange> changes = AuditChangeBuilder.Build(context.ChangeTracker.Entries().ToList());
        if (changes.Count == 0)
        {
            return;
        }

        HttpContext? httpContext = httpContextAccessor.HttpContext;
        Guid? userId = Guid.TryParse(httpContext?.User.FindFirst(CustomClaims.Sub)?.Value, out Guid id) ? id : null;
        string? traceId = Activity.Current?.TraceId.ToHexString() ?? httpContext?.TraceIdentifier;
        DateTime occurredAtUtc = dateTimeProvider.UtcNow;

        foreach (AuditChange change in changes)
        {
            var entry = new AuditEntry
            {
                Id = Guid.CreateVersion7(),
                OccurredAtUtc = occurredAtUtc,
                UserId = userId,
                EntityType = change.EntityType,
                EntityId = change.EntityId,
                Action = change.Action,
                Changes = change.Changes.ToJsonString(),
                TraceId = traceId
            };

            context.Add(entry);
            _pending.Add(entry);
        }
    }

    /// <summary>A failed save leaves its entries tracked as added; detach them so a later save doesn't write them.</summary>
    private void Discard(DbContext? context)
    {
        if (context is not null)
        {
            foreach (AuditEntry entry in _pending)
            {
                context.Entry(entry).State = EntityState.Detached;
            }
        }

        _pending.Clear();
    }
}
