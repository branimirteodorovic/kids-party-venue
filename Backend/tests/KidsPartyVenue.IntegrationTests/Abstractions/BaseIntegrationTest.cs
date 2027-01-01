using AwesomeAssertions;
using Bogus;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Infrastructure.Database;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Abstractions;

[Collection(nameof(IntegrationTestCollection))]
public abstract class BaseIntegrationTest : IDisposable
{
    protected const string BrowserUserAgent =
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";

    protected static readonly Faker Faker = new();
    private readonly IServiceScope _scope;
    protected readonly KidsPartyVenueDbContext DbContext;
    protected readonly HttpClient HttpClient;

    protected BaseIntegrationTest(IntegrationTestWebAppFactory factory)
    {
        _scope = factory.Services.CreateScope();
        DbContext = _scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        // The refresh cookie is Secure and the test server is http, so the cookie container would never send it back.
        // Tests read Set-Cookie and send the Cookie header themselves.
        // Endpoints are mapped under /api, so tests use paths relative to it ("auth/login")
        HttpClient = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            HandleCookies = false,
            BaseAddress = new Uri("http://localhost/api/")
        });
        // Without a user agent the endpoints that count visits take the caller for a bot
        HttpClient.DefaultRequestHeaders.Add("User-Agent", BrowserUserAgent);
    }

    protected async Task<Result<TResult>> SendCommand<TCommand, TResult>(TCommand command)
        where TCommand : ICommand<TResult>
    {
        ICommandHandler<TCommand, TResult> handler = _scope.ServiceProvider
            .GetRequiredService<ICommandHandler<TCommand, TResult>>();

        return await handler.Handle(command, CancellationToken.None);
    }

    public async Task<Result> SendCommand<TCommand>(TCommand command)
        where TCommand : ICommand
    {
        ICommandHandler<TCommand> handler = _scope.ServiceProvider
            .GetRequiredService<ICommandHandler<TCommand>>();

        return await handler.Handle(command, CancellationToken.None);
    }

    protected async Task<Result<TResult>> SendQuery<TQuery, TResult>(TQuery query)
        where TQuery : IQuery<TResult>
    {
        IQueryHandler<TQuery, TResult> handler = _scope.ServiceProvider
            .GetRequiredService<IQueryHandler<TQuery, TResult>>();

        return await handler.Handle(query, CancellationToken.None);
    }

    /// <summary>Waits until the request is stuck on a lock that the test's transaction holds.</summary>
    protected async Task WaitUntilBlockedAsync(Task request)
    {
        for (int i = 0; i < 200; i++)
        {
            int waiting = (await DbContext.Database
                .SqlQuery<int>($"SELECT count(*)::int FROM pg_locks WHERE NOT granted").ToListAsync()).Single();
            if (waiting > 0)
            {
                return;
            }

            request.IsCompleted.Should().BeFalse("the request should wait for the lock");
            await Task.Delay(50);
        }

        throw new TimeoutException("The request never waited for the lock");
    }

    protected async Task CleanDatabaseAsync()
    {
        await DbContext.Database.ExecuteSqlRawAsync(
            """
            
            """);
    }

    public void Dispose()
    {
        HttpClient.Dispose();
        _scope.Dispose();
    }
}
