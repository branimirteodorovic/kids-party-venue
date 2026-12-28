using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace KidsPartyVenue.Infrastructure.Database;

/// <summary>
/// Adds rows derived from a save's changes to that same save, so they commit or roll back with it. Keeps state between
/// the start and the end of a save, so it must be scoped like the context it belongs to.
/// </summary>
internal abstract class SaveRowsInterceptor<TRow> : SaveChangesInterceptor
    where TRow : class
{
    private readonly List<TRow> _pending = [];

    /// <summary>The rows to add to the save that is starting. Called again when a failed save is retried.</summary>
    protected abstract IReadOnlyList<TRow> CreateRows(DbContext context);

    /// <summary>Runs after a successful save.</summary>
    protected virtual void OnSaved()
    {
    }

    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData, InterceptionResult<int> result)
    {
        AddRows(eventData.Context);

        return result;
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData,
        InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        AddRows(eventData.Context);

        return ValueTask.FromResult(result);
    }

    public override int SavedChanges(SaveChangesCompletedEventData eventData, int result)
    {
        Complete();

        return result;
    }

    public override ValueTask<int> SavedChangesAsync(
        SaveChangesCompletedEventData eventData,
        int result,
        CancellationToken cancellationToken = default)
    {
        Complete();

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

    private void AddRows(DbContext? context)
    {
        if (context is null)
        {
            return;
        }

        foreach (TRow row in CreateRows(context))
        {
            context.Add(row);
            _pending.Add(row);
        }
    }

    private void Complete()
    {
        _pending.Clear();
        OnSaved();
    }

    /// <summary>A failed save leaves its rows tracked as added; detach them so a later save doesn't write them.</summary>
    private void Discard(DbContext? context)
    {
        if (context is not null)
        {
            foreach (TRow row in _pending)
            {
                context.Entry(row).State = EntityState.Detached;
            }
        }

        _pending.Clear();
    }
}
