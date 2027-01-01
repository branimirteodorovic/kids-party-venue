using KidsPartyVenue.Application.Abstractions.Search;
using KidsPartyVenue.IntegrationTests.Abstractions;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Search;

/// <summary>The API with a fake parser, started once for the whole class.</summary>
public sealed class ParseSearchFixture(IntegrationTestWebAppFactory factory) : IAsyncLifetime
{
    internal FakeVenueQueryParser Parser { get; } = new();

    internal WebApplicationFactory<Program> Api { get; private set; } = null!;

    public Task InitializeAsync()
    {
        Api = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.AddSingleton<IVenueQueryParser>(Parser)));

        return Task.CompletedTask;
    }

    public async Task DisposeAsync() => await Api.DisposeAsync();
}
