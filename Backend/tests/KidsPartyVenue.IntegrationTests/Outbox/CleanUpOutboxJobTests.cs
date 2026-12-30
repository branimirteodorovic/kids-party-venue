using AwesomeAssertions;
using KidsPartyVenue.Infrastructure.Outbox;
using KidsPartyVenue.IntegrationTests.Abstractions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Outbox;

public sealed class CleanUpOutboxJobTests(IntegrationTestWebAppFactory factory) : OutboxProcessingTestBase(factory)
{
    [Fact]
    public async Task Execute_ShouldDeleteOnlyMessagesProcessedOver30DaysAgo()
    {
        // Arrange
        DateTime cutoff = Start.AddDays(-30);
        DateTime longAgo = Start.AddYears(-1);
        Guid deleted = await AddAsync(longAgo, m => m.MarkProcessed(cutoff.AddSeconds(-1)));
        Guid recentlyProcessed = await AddAsync(longAgo, m => m.MarkProcessed(cutoff));
        Guid waiting = await AddAsync(longAgo, _ => { });
        Guid failed = await AddAsync(longAgo, m => m.Fail("Broken", longAgo));
        await AddHandledAsync(deleted, FirstHandlerName);
        await AddHandledAsync(waiting, FirstHandlerName);
        await AddHandledAsync(failed, FirstHandlerName);
        using IServiceScope scope = BuildServices().CreateScope();
        CleanUpOutboxJob job = ActivatorUtilities.CreateInstance<CleanUpOutboxJob>(scope.ServiceProvider);

        // Act
        await job.ExecuteAsync(CancellationToken.None);

        // Assert
        (await DbContext.OutboxMessages.Select(m => m.Id).ToListAsync())
            .Should().BeEquivalentTo([recentlyProcessed, waiting, failed]);
        (await DbContext.HandledOutboxMessages.Select(h => h.OutboxMessageId).ToListAsync())
            .Should().BeEquivalentTo([waiting, failed]);
    }

    private async Task<Guid> AddAsync(DateTime occurredAtUtc, Action<OutboxMessage> change)
    {
        OutboxMessage message = CreateMessage("ProviderBlockedDomainEvent", "{}", occurredAtUtc);
        change(message);

        return await AddMessageAsync(message);
    }
}
