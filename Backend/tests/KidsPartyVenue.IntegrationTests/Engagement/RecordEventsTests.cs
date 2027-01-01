using System.Net;
using System.Net.Http.Json;
using System.Text;
using AwesomeAssertions;
using KidsPartyVenue.API.Extensions;
using KidsPartyVenue.Application.Engagement.RecordEvents;
using KidsPartyVenue.Application.Providers.CreateProvider;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Engagement;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.IntegrationTests.Abstractions;
using KidsPartyVenue.IntegrationTests.Providers;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace KidsPartyVenue.IntegrationTests.Engagement;

/// <summary>Each test empties the table first.</summary>
public sealed class RecordEventsTests(IntegrationTestWebAppFactory factory) : ProviderEditorTestBase(factory), IAsyncLifetime
{
    private const string Path = "events";
    private const string Googlebot = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

    private readonly IntegrationTestWebAppFactory _factory = factory;

    public Task InitializeAsync() => DbContext.EngagementEvents.ExecuteDeleteAsync();

    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task RecordEvents_ShouldStoreEveryEventOfTheBatch()
    {
        // Arrange
        Guid first = await CreatePublishedProviderAsync();
        Guid second = await CreatePublishedProviderAsync();
        DateTime before = DateTime.UtcNow.AddSeconds(-1);

        // Act
        await RecordAsync(Impression(first, 1), Impression(second, 21), View(second));

        // Assert
        List<EngagementEvent> events = await GetEventsAsync();
        events.Select(e => (e.ProviderId, e.Type, e.Position)).Should().BeEquivalentTo(
        [
            (first, EngagementEventType.SearchImpression, (int?)1),
            (second, EngagementEventType.SearchImpression, 21),
            (second, EngagementEventType.ProfileView, null)
        ]);
        events.Should().OnlyContain(e => e.OccurredAtUtc >= before && e.OccurredAtUtc <= DateTime.UtcNow.AddSeconds(1));
    }

    [Fact]
    public async Task SearchAndProfile_ShouldNotWriteEvents()
    {
        // Arrange
        Guid providerId = await CreatePublishedProviderAsync();
        string slug = await DbContext.Providers.Where(p => p.Id == providerId).Select(p => p.Slug).SingleAsync();

        // Act: the second call of each comes from the cache
        foreach (string path in new[] { "providers/search?city=novi-sad&category=Venue&children=19", $"providers/{slug}" })
        {
            (await HttpClient.GetAsync(path)).StatusCode.Should().Be(HttpStatusCode.OK);
            (await HttpClient.GetAsync(path)).StatusCode.Should().Be(HttpStatusCode.OK);
        }

        // Assert
        (await GetEventsAsync()).Should().BeEmpty();
    }

    [Fact]
    public async Task RecordEvents_ShouldStoreNothingAboutTheCaller_WhenSignedIn()
    {
        // Arrange
        Guid providerId = await CreatePublishedProviderAsync();

        // Act
        HttpResponseMessage response = await SendAsync(
            HttpMethod.Post, Path, new { events = new[] { View(providerId) } }, await ParentTokenAsync());

        // Assert: a new column has to be added here, and so be checked for what it says about a parent
        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await GetEventsAsync()).Should().ContainSingle();
        List<string> columns = await DbContext.Database.SqlQuery<string>($"""
            SELECT column_name::text AS "Value" FROM information_schema.columns WHERE table_name = 'engagement_events'
            """).ToListAsync();
        columns.Should().BeEquivalentTo("id", "provider_id", "type", "occurred_at_utc", "position");
    }

    [Fact]
    public async Task RecordEvents_ShouldSkipProvidersParentsCannotSee()
    {
        // Arrange
        Guid visible = await CreatePublishedProviderAsync();
        Guid draft = await CreateProviderAsync();
        Guid hidden = await CreatePublishedProviderAsync();
        await DbContext.Database.ExecuteSqlAsync($"UPDATE providers SET hidden_at_utc = now(), hidden_reason = 'Test' WHERE id = {hidden}");
        Guid closedCategory = await CreateProviderWhereVenuesAreClosedAsync();

        // Act
        await RecordAsync(View(draft), View(hidden), View(closedCategory), View(Guid.CreateVersion7()), View(visible));
        await RecordAsync(View(draft));

        // Assert
        (await GetEventsAsync()).Should().ContainSingle().Which.ProviderId.Should().Be(visible);
    }

    [Theory]
    [InlineData("""{ "events": [] }""", "General.Validation")]
    [InlineData("""{ "events": null }""", "General.Validation")]
    [InlineData("""{ "events": [VALID, null] }""", "General.Validation")]
    [InlineData("""{ "events": [VALID, { "type": "ProfileView", "providerId": "00000000-0000-0000-0000-000000000000" }] }""", "General.Validation")]
    [InlineData("""{ "events": [VALID, { "type": "ProfileView", "providerId": "ID", "position": 1 }] }""", "General.Validation")]
    [InlineData("""{ "events": [VALID, { "type": "SearchImpression", "providerId": "ID" }] }""", "General.Validation")]
    [InlineData("""{ "events": [VALID, { "type": "SearchImpression", "providerId": "ID", "position": 0 }] }""", "General.Validation")]
    [InlineData("""{ "events": [VALID, { "type": "SearchImpression", "providerId": "ID", "position": 10001 }] }""", "General.Validation")]
    [InlineData("""{ "events": [VALID, { "type": 99, "providerId": "ID" }] }""", "General.Validation")]
    [InlineData("""{ "events": [VALID, { "type": "SlotClick", "providerId": "ID" }] }""", "General.BadRequest")]
    [InlineData("""{ "events": [VALID, { "providerId": "ID" }] }""", "General.BadRequest")]
    [InlineData("""{ }""", "General.BadRequest")]
    public async Task RecordEvents_ShouldStoreNothing_WhenTheBatchIsInvalid(string template, string errorCode)
    {
        // Arrange
        Guid providerId = await CreatePublishedProviderAsync();
        string body = template
            .Replace("VALID", """{ "type": "ProfileView", "providerId": "ID" }""")
            .Replace("ID", providerId.ToString());

        // Act
        HttpResponseMessage response = await HttpClient.PostAsync(Path, new StringContent(body, Encoding.UTF8, "application/json"));

        // Assert
        await ShouldFailWith(response, HttpStatusCode.BadRequest, errorCode);
        (await GetEventsAsync()).Should().BeEmpty();
    }

    [Fact]
    public async Task RecordEvents_ShouldTakeAFullBatchButNotMore()
    {
        // Arrange
        Guid providerId = await CreatePublishedProviderAsync();
        object[] full = [.. Enumerable.Range(1, RecordEventsCommand.MaxEvents).Select(i => Impression(providerId, i))];

        // Act
        await RecordAsync(full);
        HttpResponseMessage tooMany = await HttpClient.PostAsJsonAsync(Path, new { events = full.Append(View(providerId)) });

        // Assert
        await ShouldFailWith(tooMany, HttpStatusCode.BadRequest, "General.Validation");
        (await GetEventsAsync()).Should().HaveCount(RecordEventsCommand.MaxEvents);
    }

    [Theory]
    [InlineData(Googlebot)]
    [InlineData(null)]
    public async Task RecordEventsAndLogSearch_ShouldStoreNothing_WhenTheCallerIsABot(string? userAgent)
    {
        // Arrange
        Guid providerId = await CreatePublishedProviderAsync();
        await DbContext.SearchLogEntries.ExecuteDeleteAsync();
        HttpClient.DefaultRequestHeaders.Remove("User-Agent");
        if (userAgent is not null)
        {
            HttpClient.DefaultRequestHeaders.Add("User-Agent", userAgent);
        }

        // Act
        await RecordAsync(View(providerId));
        HttpResponseMessage search = await HttpClient.PostAsJsonAsync("providers/search/log", SearchLogBody());

        // Assert
        search.StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await GetEventsAsync()).Should().BeEmpty();
        (await DbContext.SearchLogEntries.CountAsync()).Should().Be(0);
    }

    [Theory]
    [InlineData("SearchImpression", null)]
    [InlineData("SearchImpression", 0)]
    [InlineData("ProfileView", 1)]
    public async Task Table_ShouldRejectAPositionThatDoesNotFitTheType(string type, int? position)
    {
        // Arrange
        Guid providerId = await CreatePublishedProviderAsync();

        // Act
        Func<Task> insert = () => DbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO engagement_events (id, provider_id, type, occurred_at_utc, position)
            VALUES ({Guid.CreateVersion7()}, {providerId}, {type}, now(), {position})
            """);

        // Assert
        (await insert.Should().ThrowAsync<PostgresException>()).Which.ConstraintName.Should().Be("ck_engagement_events_position");
    }

    [Fact]
    public async Task RecordEvents_ShouldReturn429_WhenRateLimitExceeded()
    {
        // Arrange
        const int permitLimit = 3;

        await using WebApplicationFactory<Program> limitedFactory = _factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
                services.PostConfigure<EventsRateLimitOptions>(options => options.PermitLimit = permitLimit)));
        using HttpClient client = limitedFactory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("http://localhost/api/")
        });
        client.DefaultRequestHeaders.Add("User-Agent", BrowserUserAgent);

        // Act: the search log has a limit of its own
        List<HttpStatusCode> statusCodes = [];
        for (int i = 0; i < permitLimit + 1; i++)
        {
            statusCodes.Add((await client.PostAsJsonAsync(Path, new { events = new[] { View(Guid.CreateVersion7()) } })).StatusCode);
        }

        HttpResponseMessage search = await client.PostAsJsonAsync("providers/search/log", SearchLogBody());

        // Assert
        statusCodes.Take(permitLimit).Should().OnlyContain(s => s == HttpStatusCode.NoContent);
        statusCodes.Last().Should().Be(HttpStatusCode.TooManyRequests);
        search.StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    private static object SearchLogBody() =>
        new { searchId = Guid.NewGuid(), city = "novi-sad", category = "Venue", hasText = false, language = "sr", resultCount = 3 };

    private static object Impression(Guid providerId, int position) => new { type = "SearchImpression", providerId, position };

    private static object View(Guid providerId) => new { type = "ProfileView", providerId };

    private async Task RecordAsync(params object[] events)
    {
        HttpResponseMessage response = await HttpClient.PostAsJsonAsync(Path, new { events });
        response.StatusCode.Should().Be(HttpStatusCode.NoContent, await response.Content.ReadAsStringAsync());
    }

    private Task<List<EngagementEvent>> GetEventsAsync() => DbContext.EngagementEvents.AsNoTracking().ToListAsync();

    private async Task<Guid> CreatePublishedProviderAsync()
    {
        Guid providerId = await CreateProviderAsync();
        await PublishAsync(providerId);

        return providerId;
    }

    /// <summary>Venues are open only in Novi Sad.</summary>
    private async Task<Guid> CreateProviderWhereVenuesAreClosedAsync()
    {
        Guid cityId = await GetCityIdAsync(CityWithoutDistrictsSlug);
        Result<CreateProviderResponse> created = await SendCommand<CreateProviderCommand, CreateProviderResponse>(
            new CreateProviderCommand(
                UniqueName(), ProviderCategory.Venue, null, Faker.Address.StreetAddress(), cityId, null, 44.8125, 20.4612, null));
        created.IsSuccess.Should().BeTrue();
        await PublishAsync(created.Value.Id);

        return created.Value.Id;
    }

    private Task PublishAsync(Guid providerId) =>
        DbContext.Database.ExecuteSqlAsync($"UPDATE providers SET status = 'Published' WHERE id = {providerId}");
}
