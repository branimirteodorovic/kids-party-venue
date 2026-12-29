using AwesomeAssertions;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Infrastructure.Database;
using KidsPartyVenue.Infrastructure.Outbox;
using KidsPartyVenue.IntegrationTests.Abstractions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Outbox;

public sealed class OutboxProcessorTests(IntegrationTestWebAppFactory factory) : OutboxProcessingTestBase(factory)
{
    private readonly List<string> _handled = [];

    [Fact]
    public async Task Process_ShouldPassEventToEveryHandlerOnce()
    {
        // Arrange
        List<ProviderBlockedDomainEvent> first = [];
        List<ProviderBlockedDomainEvent> second = [];
        OutboxProcessor processor = CreateProcessor(
            (domainEvent, _, _) => Add(first, domainEvent),
            (domainEvent, _, _) => Add(second, domainEvent));
        Guid id = await AddMessageAsync("Šta je „ovo“?");

        // Act
        await processor.ProcessDueMessagesAsync(CancellationToken.None);
        await processor.ProcessDueMessagesAsync(CancellationToken.None);

        // Assert
        first.Should().ContainSingle().Which.Reason.Should().Be("Šta je „ovo“?");
        second.Should().Equal(first);
        OutboxMessage message = await GetMessageAsync(id);
        message.ProcessedAtUtc.Should().Be(Start);
        message.FailedAtUtc.Should().BeNull();
        message.Attempts.Should().Be(0);
        message.LastError.Should().BeNull();
    }

    [Fact]
    public async Task Process_ShouldMarkProcessed_WhenEventHasNoHandler()
    {
        // Arrange
        OutboxProcessor processor = CreateProcessor();
        Guid id = await AddMessageAsync("Provera");

        // Act
        await processor.ProcessDueMessagesAsync(CancellationToken.None);

        // Assert
        (await GetMessageAsync(id)).ProcessedAtUtc.Should().Be(Start);
    }

    [Fact]
    public async Task Process_ShouldTakeOldestFirst_AndStopAtTheLimit()
    {
        // Arrange: stored newest first
        OutboxProcessor processor = CreateProcessor(Record);
        const int count = OutboxProcessor.MaxMessagesPerRun + 1;
        for (int i = count; i > 0; i--)
        {
            await AddMessageAsync($"{i}", Start.AddMinutes(i));
        }

        // Act
        await processor.ProcessDueMessagesAsync(CancellationToken.None);
        int handledByFirstRun = _handled.Count;
        await processor.ProcessDueMessagesAsync(CancellationToken.None);

        // Assert
        handledByFirstRun.Should().Be(OutboxProcessor.MaxMessagesPerRun);
        _handled.Should().Equal(Enumerable.Range(1, count).Select(i => $"{i}"));
    }

    [Fact]
    public async Task Process_ShouldRetryAfterTheWait_AndGoOnWithTheNextMessage()
    {
        // Arrange
        bool isBroken = true;
        OutboxProcessor processor = CreateProcessor((domainEvent, services, cancellationToken) =>
            domainEvent.Reason == "first" && isBroken
                ? throw new InvalidOperationException("Mail server is down", new TimeoutException("No answer"))
                : Record(domainEvent, services, cancellationToken));
        Guid id = await AddMessageAsync("first");
        await AddMessageAsync("second", Start.AddSeconds(1));

        // Act
        await processor.ProcessDueMessagesAsync(CancellationToken.None);
        OutboxMessage afterFailure = await GetMessageAsync(id);
        isBroken = false;
        UtcNow = Start.AddSeconds(59);
        await processor.ProcessDueMessagesAsync(CancellationToken.None);
        List<string> handledBeforeTheWait = [.. _handled];
        UtcNow = Start.AddMinutes(1);
        await processor.ProcessDueMessagesAsync(CancellationToken.None);

        // Assert
        afterFailure.Attempts.Should().Be(1);
        afterFailure.NextAttemptAtUtc.Should().Be(Start.AddMinutes(1));
        afterFailure.ProcessedAtUtc.Should().BeNull();
        afterFailure.FailedAtUtc.Should().BeNull();
        afterFailure.LastError.Should().Be("InvalidOperationException: Mail server is down ---> TimeoutException: No answer");
        handledBeforeTheWait.Should().Equal("second");
        _handled.Should().Equal("second", "first");
        (await GetMessageAsync(id)).ProcessedAtUtc.Should().Be(UtcNow);
    }

    [Fact]
    public async Task Process_ShouldGiveUp_AfterTheSixthAttempt()
    {
        // Arrange
        int calls = 0;
        OutboxProcessor processor = CreateProcessor((_, _, _) =>
        {
            calls++;
            throw new InvalidOperationException($"Failure {calls}");
        });
        Guid id = await AddMessageAsync("Provera");
        List<TimeSpan> waits = [];

        // Act
        await processor.ProcessDueMessagesAsync(CancellationToken.None);
        while ((await GetMessageAsync(id)).NextAttemptAtUtc is { } nextAttemptAtUtc)
        {
            waits.Add(nextAttemptAtUtc - UtcNow);
            UtcNow = nextAttemptAtUtc;
            await processor.ProcessDueMessagesAsync(CancellationToken.None);
        }

        DateTime gaveUpAtUtc = UtcNow;
        UtcNow = UtcNow.AddYears(1);
        await processor.ProcessDueMessagesAsync(CancellationToken.None);

        // Assert
        waits.Should().Equal(
            TimeSpan.FromMinutes(1), TimeSpan.FromMinutes(5), TimeSpan.FromMinutes(30), TimeSpan.FromHours(2), TimeSpan.FromHours(12));
        calls.Should().Be(6);
        OutboxMessage message = await GetMessageAsync(id);
        message.Attempts.Should().Be(6);
        message.FailedAtUtc.Should().Be(gaveUpAtUtc);
        message.ProcessedAtUtc.Should().BeNull();
        message.LastError.Should().Be("InvalidOperationException: Failure 6");
    }

    [Theory]
    [InlineData("NoSuchDomainEvent", "{}")]
    [InlineData(nameof(ProviderBlockedDomainEvent), "{}")]
    public async Task Process_ShouldFailAtOnce_WhenMessageCannotBeRead(string type, string content)
    {
        // Arrange
        OutboxProcessor processor = CreateProcessor(Record);
        Guid id = await AddMessageAsync(CreateMessage(type, content, Start));
        await AddMessageAsync("next", Start.AddSeconds(1));

        // Act
        await processor.ProcessDueMessagesAsync(CancellationToken.None);

        // Assert
        OutboxMessage message = await GetMessageAsync(id);
        message.FailedAtUtc.Should().Be(Start);
        message.ProcessedAtUtc.Should().BeNull();
        message.NextAttemptAtUtc.Should().BeNull();
        message.Attempts.Should().Be(1);
        message.LastError.Should().StartWith("JsonException: ");
        _handled.Should().Equal("next");
    }

    [Fact]
    public async Task Process_ShouldKeepHandlersApart_WhenOneThrows()
    {
        // Arrange: the first handler leaves an unsaved row behind, and the second saves its own context
        Guid leftover = Guid.CreateVersion7();
        OutboxProcessor processor = CreateProcessor(
            (_, services, _) =>
            {
                services.GetRequiredService<KidsPartyVenueDbContext>().OutboxMessages.Add(
                    new OutboxMessage { Id = leftover, Type = "Leftover", OccurredAtUtc = Start.AddDays(1) });
                throw new InvalidOperationException("Broken");
            },
            async (domainEvent, services, cancellationToken) =>
            {
                await services.GetRequiredService<KidsPartyVenueDbContext>().SaveChangesAsync(cancellationToken);
                await Record(domainEvent, services, cancellationToken);
            });
        Guid id = await AddMessageAsync("Provera");

        // Act
        await processor.ProcessDueMessagesAsync(CancellationToken.None);

        // Assert
        _handled.Should().Equal("Provera");
        (await DbContext.OutboxMessages.AnyAsync(m => m.Id == leftover)).Should().BeFalse();
        (await GetMessageAsync(id)).Attempts.Should().Be(1);
    }

    [Fact]
    public async Task Process_ShouldSkipMessage_WhenAnotherRunHoldsIt()
    {
        // Arrange
        OutboxProcessor processor = CreateProcessor(Record);
        Guid lockedId = await AddMessageAsync("locked");
        await AddMessageAsync("free", Start.AddSeconds(1));

        // Act
        await using (IDbContextTransaction transaction = await DbContext.Database.BeginTransactionAsync())
        {
            await DbContext.Database.ExecuteSqlAsync($"SELECT 1 FROM outbox_messages WHERE id = {lockedId} FOR UPDATE");
            await processor.ProcessDueMessagesAsync(CancellationToken.None).WaitAsync(TimeSpan.FromSeconds(20));
        }

        List<string> handledWhileLocked = [.. _handled];
        await processor.ProcessDueMessagesAsync(CancellationToken.None);

        // Assert
        handledWhileLocked.Should().Equal("free");
        _handled.Should().Equal("free", "locked");
    }

    [Fact]
    public async Task Process_ShouldLeaveMessageWaiting_WhenCancelled()
    {
        // Arrange
        using var shutdown = new CancellationTokenSource();
        OutboxProcessor processor = CreateProcessor(async (_, _, cancellationToken) =>
        {
            await shutdown.CancelAsync();
            cancellationToken.ThrowIfCancellationRequested();
        });
        Guid id = await AddMessageAsync("Provera");

        // Act
        Func<Task> act = () => processor.ProcessDueMessagesAsync(shutdown.Token);

        // Assert
        await act.Should().ThrowAsync<OperationCanceledException>();
        OutboxMessage message = await GetMessageAsync(id);
        message.Attempts.Should().Be(0);
        message.LastError.Should().BeNull();
        message.NextAttemptAtUtc.Should().BeNull();
        message.ProcessedAtUtc.Should().BeNull();
        message.FailedAtUtc.Should().BeNull();
    }

    [Fact]
    public async Task Process_ShouldStoreError_WhenItIsLongAndHasNullCharacters()
    {
        // Arrange: the limit falls in the middle of an emoji
        const string prefix = "InvalidOperationException: ";
        string text = new('a', OutboxMessage.LastErrorMaxLength - prefix.Length - 1);
        OutboxProcessor processor = CreateProcessor((_, _, _) => throw new InvalidOperationException($"\0{text}🎈 and more"));
        Guid id = await AddMessageAsync("Provera");

        // Act
        await processor.ProcessDueMessagesAsync(CancellationToken.None);

        // Assert
        (await GetMessageAsync(id)).LastError.Should().Be(prefix + text);
    }

    [Fact]
    public async Task Process_ShouldStoreError_WhenItHasHalfAnEmoji()
    {
        // Arrange
        OutboxProcessor processor = CreateProcessor((_, _, _) => throw new InvalidOperationException("Name " + "🎈"[0]));
        Guid id = await AddMessageAsync("Provera");

        // Act
        await processor.ProcessDueMessagesAsync(CancellationToken.None);

        // Assert
        (await GetMessageAsync(id)).LastError.Should().Be("InvalidOperationException: Name \uFFFD");
    }

    private OutboxProcessor CreateProcessor(params TestHandler[] handlers) =>
        BuildServices(handlers).GetRequiredService<OutboxProcessor>();

    private Task Record(ProviderBlockedDomainEvent domainEvent, IServiceProvider services, CancellationToken cancellationToken) =>
        Add(_handled, domainEvent.Reason);

    private static Task Add<T>(List<T> list, T item)
    {
        list.Add(item);

        return Task.CompletedTask;
    }
}
