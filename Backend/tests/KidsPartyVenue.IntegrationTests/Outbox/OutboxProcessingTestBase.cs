using AwesomeAssertions;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Infrastructure;
using KidsPartyVenue.Infrastructure.Outbox;
using KidsPartyVenue.IntegrationTests.Abstractions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Outbox;

/// <summary>An empty outbox, a clock the test moves, and services with the test's own event handlers.</summary>
public abstract class OutboxProcessingTestBase(IntegrationTestWebAppFactory factory) : BaseIntegrationTest(factory), IAsyncLifetime
{
    protected static readonly DateTime Start = new(2026, 12, 28, 10, 0, 0, DateTimeKind.Utc);

    protected const string FirstHandlerName = nameof(FirstHandler);
    protected const string SecondHandlerName = nameof(SecondHandler);

    private readonly IntegrationTestWebAppFactory _factory = factory;
    private readonly TestClock _clock = new() { UtcNow = Start };
    private ServiceProvider? _services;

    protected DateTime UtcNow
    {
        get => _clock.UtcNow;
        set => _clock.UtcNow = value;
    }

    public async Task InitializeAsync() => await DbContext.OutboxMessages.ExecuteDeleteAsync();

    public async Task DisposeAsync()
    {
        if (_services is not null)
        {
            await _services.DisposeAsync();
        }
    }

    /// <summary>
    /// The real infrastructure on the test database, with up to two handlers for <see cref="ProviderBlockedDomainEvent"/>.
    /// They get a class each, because a handled message is recorded under the class name.
    /// </summary>
    protected IServiceProvider BuildServices(params TestHandler[] handlers)
    {
        IConfiguration configuration = _factory.Services.GetRequiredService<IConfiguration>();
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton(configuration);
        services.AddSingleton<IDateTimeProvider>(_clock);
        services.AddInfrastructure(configuration, configuration.GetConnectionString("Database")!);

        handlers.Length.Should().BeLessThanOrEqualTo(2, "there are two handler classes");
        if (handlers.Length > 0)
        {
            services.AddScoped<IDomainEventHandler<ProviderBlockedDomainEvent>>(provider => new FirstHandler(provider, handlers[0]));
        }

        if (handlers.Length > 1)
        {
            services.AddScoped<IDomainEventHandler<ProviderBlockedDomainEvent>>(provider => new SecondHandler(provider, handlers[1]));
        }

        _services.Should().BeNull("a test builds its services once");
        _services = services.BuildServiceProvider();

        return _services;
    }

    /// <summary>Stores a waiting message for a <see cref="ProviderBlockedDomainEvent"/> with this reason.</summary>
    protected async Task<Guid> AddMessageAsync(string reason, DateTime? occurredAtUtc = null)
    {
        var domainEvent = new ProviderBlockedDomainEvent(Guid.CreateVersion7(), reason, occurredAtUtc ?? Start);

        return await AddMessageAsync(CreateMessage(
            DomainEventSerializer.GetTypeName(domainEvent), DomainEventSerializer.Serialize(domainEvent), domainEvent.OccurredAtUtc));
    }

    protected async Task<Guid> AddMessageAsync(OutboxMessage message)
    {
        DbContext.OutboxMessages.Add(message);
        await DbContext.SaveChangesAsync();
        DbContext.ChangeTracker.Clear();

        return message.Id;
    }

    protected static OutboxMessage CreateMessage(string type, string content, DateTime occurredAtUtc) => new()
    {
        Id = Guid.CreateVersion7(),
        Type = type,
        Content = content,
        OccurredAtUtc = occurredAtUtc
    };

    protected async Task<OutboxMessage> GetMessageAsync(Guid id) =>
        await DbContext.OutboxMessages.AsNoTracking().SingleAsync(m => m.Id == id);

    protected async Task<List<string>> GetHandledByAsync(Guid messageId) =>
        await DbContext.HandledOutboxMessages
            .Where(h => h.OutboxMessageId == messageId)
            .OrderBy(h => h.Handler)
            .Select(h => h.Handler)
            .ToListAsync();

    /// <summary>Records, as the processor would, that a handler succeeded for a message.</summary>
    protected async Task AddHandledAsync(Guid messageId, string handler)
    {
        DbContext.HandledOutboxMessages.Add(
            new HandledOutboxMessage { OutboxMessageId = messageId, Handler = handler, HandledAtUtc = Start });
        await DbContext.SaveChangesAsync();
        DbContext.ChangeTracker.Clear();
    }

    protected delegate Task TestHandler(
        ProviderBlockedDomainEvent domainEvent, IServiceProvider services, CancellationToken cancellationToken);

    private abstract class DelegateHandler(IServiceProvider services, TestHandler handler)
        : IDomainEventHandler<ProviderBlockedDomainEvent>
    {
        public Task Handle(ProviderBlockedDomainEvent domainEvent, CancellationToken cancellationToken) =>
            handler(domainEvent, services, cancellationToken);
    }

    private sealed class FirstHandler(IServiceProvider services, TestHandler handler) : DelegateHandler(services, handler);

    private sealed class SecondHandler(IServiceProvider services, TestHandler handler) : DelegateHandler(services, handler);

    private sealed class TestClock : IDateTimeProvider
    {
        public DateTime UtcNow { get; set; }
    }
}
