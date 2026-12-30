using System.Reflection;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Infrastructure.Database;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace KidsPartyVenue.Infrastructure.Outbox;

/// <summary>
/// Passes waiting outbox messages to the handlers of their event. A message's row stays locked while its handlers run, so
/// parallel runs skip it and a crash releases it. A handler that succeeded isn't run again when the message is retried.
/// </summary>
internal sealed class OutboxProcessor(
    IServiceScopeFactory scopeFactory,
    IDateTimeProvider dateTimeProvider,
    ILogger<OutboxProcessor> logger)
{
    public const int MaxMessagesPerRun = 100;

    private static readonly MethodInfo DispatchMethod = typeof(OutboxProcessor)
        .GetMethod(nameof(DispatchAsync), BindingFlags.Instance | BindingFlags.NonPublic)!;

    public async Task ProcessDueMessagesAsync(CancellationToken cancellationToken)
    {
        int taken = 0;
        while (taken < MaxMessagesPerRun && await ProcessNextAsync(cancellationToken))
        {
            taken++;
        }
    }

    /// <summary>Returns false when no message is due.</summary>
    private async Task<bool> ProcessNextAsync(CancellationToken cancellationToken)
    {
        await using AsyncServiceScope scope = scopeFactory.CreateAsyncScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        await using IDbContextTransaction transaction = await context.Database.BeginTransactionAsync(cancellationToken);

        OutboxMessage? message = await LockNextAsync(context, cancellationToken);
        if (message is null)
        {
            return false;
        }

        await HandleAsync(context, message, cancellationToken);

        // The handlers are done, so a shutdown now shouldn't lose the result and run them again
        await context.SaveChangesAsync(CancellationToken.None);
        await transaction.CommitAsync(CancellationToken.None);

        return true;
    }

    private async Task<OutboxMessage?> LockNextAsync(KidsPartyVenueDbContext context, CancellationToken cancellationToken)
    {
        DateTime utcNow = dateTimeProvider.UtcNow;

        // FromSql sends the interpolated value as a parameter. The lock is NO KEY because a plain FOR UPDATE would block the
        // foreign key check when a handler's record is inserted on another connection.
        List<OutboxMessage> messages = await context.OutboxMessages
            .FromSql($"""
                SELECT *
                FROM outbox_messages
                WHERE processed_at_utc IS NULL
                  AND failed_at_utc IS NULL
                  AND (next_attempt_at_utc IS NULL OR next_attempt_at_utc <= {utcNow})
                ORDER BY occurred_at_utc, id
                LIMIT 1
                FOR NO KEY UPDATE SKIP LOCKED
                """)
            .ToListAsync(cancellationToken);

        return messages.SingleOrDefault();
    }

    /// <summary>Runs the message's handlers and records the outcome on it.</summary>
    private async Task HandleAsync(
        KidsPartyVenueDbContext context, OutboxMessage message, CancellationToken cancellationToken)
    {
        IDomainEvent domainEvent;
        try
        {
            domainEvent = DomainEventSerializer.Deserialize(message.Type, message.Content);
        }
        // Whatever the reason, an unreadable message must not stay at the head of the queue
        catch (Exception exception)
        {
            message.Fail(Describe(exception), dateTimeProvider.UtcNow);
            logger.LogError(exception, "Outbox message {MessageId} ({EventType}) can't be read", message.Id, message.Type);

            return;
        }

        HashSet<string> alreadyHandledBy = await context.HandledOutboxMessages
            .Where(h => h.OutboxMessageId == message.Id)
            .Select(h => h.Handler)
            .ToHashSetAsync(cancellationToken);

        List<Exception> exceptions = await (Task<List<Exception>>)DispatchMethod
            .MakeGenericMethod(domainEvent.GetType())
            .Invoke(this, [message.Id, domainEvent, alreadyHandledBy, cancellationToken])!;

        if (exceptions.Count == 0)
        {
            message.MarkProcessed(dateTimeProvider.UtcNow);

            return;
        }

        message.RecordFailedAttempt(string.Join('\n', exceptions.Select(Describe)), dateTimeProvider.UtcNow);

        LogLevel level = message.FailedAtUtc is null ? LogLevel.Warning : LogLevel.Error;
        foreach (Exception exception in exceptions)
        {
            logger.Log(
                level,
                exception,
                "Outbox message {MessageId} ({EventType}) failed on attempt {Attempt}, next attempt at {NextAttemptAtUtc}",
                message.Id,
                message.Type,
                message.Attempts,
                message.NextAttemptAtUtc);
        }
    }

    /// <summary>Runs every handler that hasn't succeeded yet, each in its own scope, and returns what they threw.</summary>
    private async Task<List<Exception>> DispatchAsync<TEvent>(
        Guid messageId, TEvent domainEvent, HashSet<string> alreadyHandledBy, CancellationToken cancellationToken)
        where TEvent : IDomainEvent
    {
        List<Exception> exceptions = [];
        int handlerCount = 1;

        for (int i = 0; i < handlerCount; i++)
        {
            try
            {
                await using AsyncServiceScope scope = scopeFactory.CreateAsyncScope();
                IDomainEventHandler<TEvent>[] handlers =
                    scope.ServiceProvider.GetServices<IDomainEventHandler<TEvent>>().ToArray();
                handlerCount = handlers.Length;

                if (i < handlerCount && !alreadyHandledBy.Contains(handlers[i].GetType().Name))
                {
                    await RunHandlerAsync(scope.ServiceProvider, handlers[i], messageId, domainEvent, cancellationToken);
                }
            }
            // During a shutdown nothing is recorded, and the message is simply taken again later
            catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
            {
                exceptions.Add(exception);
            }
        }

        return exceptions;
    }

    /// <summary>Runs the handler and records its success in one transaction, so its changes and the record go together.</summary>
    private async Task RunHandlerAsync<TEvent>(
        IServiceProvider services,
        IDomainEventHandler<TEvent> handler,
        Guid messageId,
        TEvent domainEvent,
        CancellationToken cancellationToken)
        where TEvent : IDomainEvent
    {
        KidsPartyVenueDbContext context = services.GetRequiredService<KidsPartyVenueDbContext>();
        await using IDbContextTransaction transaction = await context.Database.BeginTransactionAsync(cancellationToken);

        await handler.Handle(domainEvent, cancellationToken);

        // Not SaveChanges, which would also save what the handler left unsaved. No cancellation from here on: the handler is
        // done, so a shutdown now shouldn't run it again.
        await context.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO handled_outbox_messages (outbox_message_id, handler, handled_at_utc)
            VALUES ({messageId}, {handler.GetType().Name}, {dateTimeProvider.UtcNow})
            """,
            CancellationToken.None);
        await transaction.CommitAsync(CancellationToken.None);
    }

    /// <summary>Types and messages only; the log has the stack trace.</summary>
    private static string Describe(Exception exception)
    {
        string description = $"{exception.GetType().Name}: {exception.Message}";

        return exception.InnerException is null ? description : $"{description} ---> {Describe(exception.InnerException)}";
    }
}
