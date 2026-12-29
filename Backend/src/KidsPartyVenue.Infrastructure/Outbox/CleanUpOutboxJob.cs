using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Infrastructure.Database;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace KidsPartyVenue.Infrastructure.Outbox;

/// <summary>Deletes messages processed a while ago. Failed ones stay until someone deals with them.</summary>
internal sealed class CleanUpOutboxJob(
    KidsPartyVenueDbContext context,
    IDateTimeProvider dateTimeProvider,
    ILogger<CleanUpOutboxJob> logger)
{
    private const int RetentionDays = 30;

    public async Task ExecuteAsync(CancellationToken cancellationToken)
    {
        DateTime cutoff = dateTimeProvider.UtcNow.AddDays(-RetentionDays);

        int deleted = await context.OutboxMessages
            .Where(m => m.ProcessedAtUtc < cutoff)
            .ExecuteDeleteAsync(cancellationToken);

        logger.LogInformation("Deleted {Count} processed outbox messages", deleted);
    }
}
