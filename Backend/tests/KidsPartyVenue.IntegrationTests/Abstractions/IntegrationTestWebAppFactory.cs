using System.Security.Cryptography;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Testcontainers.PostgreSql;

namespace KidsPartyVenue.IntegrationTests.Abstractions;

public class IntegrationTestWebAppFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly PostgreSqlContainer _dbContainer = new PostgreSqlBuilder("postgis/postgis:18-3.6")
        .WithDatabase("kids-party-venue")
        .WithUsername("postgres")
        .WithPassword("postgres")
        .Build();

    private readonly string _mediaPath = Path.Combine(Path.GetTempPath(), $"kids-party-venue-media-{Guid.NewGuid()}");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        Environment.SetEnvironmentVariable("ConnectionStrings__Database", _dbContainer.GetConnectionString());
        Environment.SetEnvironmentVariable("BackgroundJobs__ServerEnabled", "false");
        Environment.SetEnvironmentVariable("Media__Storage", "Local");
        Environment.SetEnvironmentVariable("Media__LocalPath", _mediaPath);
        // Tests share one client IP, so the default limit would cause spurious 429s
        Environment.SetEnvironmentVariable("RateLimiting__Auth__PermitLimit", "100000");
        // The admin uploads for many tests, more than one user may in ten minutes
        Environment.SetEnvironmentVariable("RateLimiting__Uploads__PermitLimit", "100000");
        Environment.SetEnvironmentVariable("RateLimiting__SearchLog__PermitLimit", "100000");
        Environment.SetEnvironmentVariable("RateLimiting__Events__PermitLimit", "100000");
        Environment.SetEnvironmentVariable("RateLimiting__ParseSearch__PermitLimit", "100000");
        // Wins over a key in the developer's user secrets, so no test calls the real API
        Environment.SetEnvironmentVariable("Anthropic__ApiKey", "");
        // Lets the development seeder create the admin; Identity needs a digit and a lowercase letter
        Environment.SetEnvironmentVariable(
            "Seed__AdminPassword",
            $"{Convert.ToHexString(RandomNumberGenerator.GetBytes(8))}a1");
        // CI has no user secrets; a random key per run is enough for tests
        Environment.SetEnvironmentVariable(
            "Authentication__SigningKey",
            Convert.ToBase64String(RandomNumberGenerator.GetBytes(48)));
    }

    public async Task InitializeAsync()
    {
        await _dbContainer.StartAsync();
    }

    public new async Task DisposeAsync()
    {
        await _dbContainer.StopAsync();

        if (Directory.Exists(_mediaPath))
        {
            Directory.Delete(_mediaPath, recursive: true);
        }
    }
}
