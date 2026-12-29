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
/// parallel runs skip it and a crash releases it.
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

        await HandleAsync(message, cancellationToken);

        // The handlers are done, so a shutdown now shouldn't lose the result and run them again
        await context.SaveChangesAsync(CancellationToken.None);
        await transaction.CommitAsync(CancellationToken.None);

        return true;
    }

    private async Task<OutboxMessage?> LockNextAsync(KidsPartyVenueDbContext context, CancellationToken cancellationToken)
    {
        DateTime utcNow = dateTimeProvider.UtcNow;

        // FromSql sends the interpolated value as a parameter
        List<OutboxMessage> messages = await context.OutboxMessages
            .FromSql($"""
                SELECT *
                FROM outbox_messages
                WHERE processed_at_utc IS NULL
                  AND failed_at_utc IS NULL
                  AND (next_attempt_at_utc IS NULL OR next_attempt_at_utc <= {utcNow})
                ORDER BY occurred_at_utc, id
                LIMIT 1
                FOR UPDATE SKIP LOCKED
                """)
            .ToListAsync(cancellationToken);

        return messages.SingleOrDefault();
    }

    /// <summary>Runs the message's handlers and records the outcome on it.</summary>
    private async Task HandleAsync(OutboxMessage message, CancellationToken cancellationToken)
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

        List<Exception> exceptions = await (Task<List<Exception>>)DispatchMethod
            .MakeGenericMethod(domainEvent.GetType())
            .Invoke(this, [domainEvent, cancellationToken])!;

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

    /// <summary>Runs every handler, each in its own scope, and returns what they threw.</summary>
    private async Task<List<Exception>> DispatchAsync<TEvent>(TEvent domainEvent, CancellationToken cancellationToken)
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

                if (i < handlerCount)
                {
                    await handlers[i].Handle(domainEvent, cancellationToken);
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

    /// <summary>Types and messages only; the log has the stack trace.</summary>
    private static string Describe(Exception exception)
    {
        string description = $"{exception.GetType().Name}: {exception.Message}";

        return exception.InnerException is null ? description : $"{description} ---> {Describe(exception.InnerException)}";
    }
}
