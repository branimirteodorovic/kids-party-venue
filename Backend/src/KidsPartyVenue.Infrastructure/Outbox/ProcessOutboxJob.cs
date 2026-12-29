using Hangfire;

namespace KidsPartyVenue.Infrastructure.Outbox;

// The next run is the retry, so a failed run isn't repeated or kept in Hangfire's list of failed jobs
[AutomaticRetry(Attempts = 0, OnAttemptsExceeded = AttemptsExceededAction.Delete)]
internal sealed class ProcessOutboxJob(OutboxProcessor processor)
{
    public Task ExecuteAsync(CancellationToken cancellationToken) => processor.ProcessDueMessagesAsync(cancellationToken);
}
