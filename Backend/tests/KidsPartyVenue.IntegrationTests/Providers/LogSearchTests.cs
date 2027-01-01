using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using AwesomeAssertions;
using KidsPartyVenue.API.Extensions;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.IntegrationTests.Abstractions;
using KidsPartyVenue.IntegrationTests.Users;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Providers;

/// <summary>Searches in Novi Sad, the city the seed opens. Each test empties the log first.</summary>
public sealed class LogSearchTests(IntegrationTestWebAppFactory factory) : BaseIntegrationTest(factory), IAsyncLifetime
{
    private const string Path = "providers/search/log";
    private const string CitySlug = "novi-sad";

    private readonly IntegrationTestWebAppFactory _factory = factory;

    public Task InitializeAsync() => DbContext.SearchLogEntries.ExecuteDeleteAsync();

    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task LogSearch_ShouldStoreEveryFilter()
    {
        // Arrange
        Guid searchId = Guid.NewGuid();
        Guid cityId = await DbContext.Cities.Where(c => c.Slug == CitySlug).Select(c => c.Id).SingleAsync();
        var districts = await DbContext.Districts.Where(d => d.CityId == cityId).OrderBy(d => d.Slug).Take(2)
            .Select(d => new { d.Id, d.Slug }).ToListAsync();
        var amenities = await DbContext.Amenities.OrderBy(a => a.Slug).Take(2).Select(a => new { a.Id, a.Slug }).ToListAsync();
        DateTime before = DateTime.UtcNow.AddSeconds(-1);

        // Act
        await LogAsync(new
        {
            searchId,
            city = CitySlug,
            category = "Venue",
            children = 20,
            adults = 15,
            ages = new[] { "From7To10", "From4To6" },
            districts = districts.Select(d => d.Slug),
            amenities = amenities.Select(a => a.Slug),
            ownCake = true,
            ownFood = true,
            pricePerChildFrom = 800,
            pricePerChildTo = 2000,
            budget = 9_999_999_999,
            hasText = true,
            language = "ru",
            resultCount = 7
        });

        // Assert
        SearchLogEntry entry = await SingleEntryAsync();
        entry.SearchId.Should().Be(searchId);
        entry.SearchedAtUtc.Should().BeOnOrAfter(before).And.BeOnOrBefore(DateTime.UtcNow.AddSeconds(1));
        entry.CityId.Should().Be(cityId);
        entry.Category.Should().Be(ProviderCategory.Venue);
        entry.DistrictIds.Should().BeEquivalentTo(districts.Select(d => d.Id));
        entry.AmenityIds.Should().BeEquivalentTo(amenities.Select(a => a.Id));
        entry.Ages.Should().Equal(AgeGroup.From4To6, AgeGroup.From7To10);
        entry.Children.Should().Be(20);
        entry.Adults.Should().Be(15);
        entry.OwnCake.Should().BeTrue();
        entry.OwnFood.Should().BeTrue();
        entry.PricePerChildFrom.Should().Be(800);
        entry.PricePerChildTo.Should().Be(2000);
        entry.Budget.Should().Be(9_999_999_999);
        entry.HasText.Should().BeTrue();
        entry.Language.Should().Be(Language.Ru);
        entry.ResultCount.Should().Be(7);
    }

    [Fact]
    public async Task LogSearch_ShouldLeaveFiltersEmpty_WhenNoneWereChosenAndNothingWasFound()
    {
        // Act
        await LogAsync(Minimal(Guid.NewGuid(), resultCount: 0));

        // Assert
        SearchLogEntry entry = await SingleEntryAsync();
        entry.DistrictIds.Should().BeEmpty();
        entry.AmenityIds.Should().BeEmpty();
        entry.Ages.Should().BeEmpty();
        entry.Children.Should().BeNull();
        entry.Adults.Should().BeNull();
        entry.OwnCake.Should().BeFalse();
        entry.OwnFood.Should().BeFalse();
        entry.PricePerChildFrom.Should().BeNull();
        entry.PricePerChildTo.Should().BeNull();
        entry.Budget.Should().BeNull();
        entry.HasText.Should().BeFalse();
        entry.Language.Should().Be(Language.Sr);
        entry.ResultCount.Should().Be(0);
    }

    [Fact]
    public async Task Search_ShouldNotWriteToTheLog()
    {
        // Arrange
        string search = $"providers/search?city={CitySlug}&category=Venue&children=17";

        // Act: the second one comes from the cache
        (await HttpClient.GetAsync(search)).StatusCode.Should().Be(HttpStatusCode.OK);
        (await HttpClient.GetAsync(search)).StatusCode.Should().Be(HttpStatusCode.OK);

        // Assert
        (await DbContext.SearchLogEntries.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task LogSearch_ShouldStoreNothingAboutTheCaller_WhenSignedIn()
    {
        // Arrange
        string accessToken = (await HttpClient.RegisterAndLoginAsync(Faker)).AccessToken;
        var message = new HttpRequestMessage(HttpMethod.Post, Path) { Content = JsonContent.Create(Minimal(Guid.NewGuid())) };
        message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

        // Act
        HttpResponseMessage response = await HttpClient.SendAsync(message);

        // Assert: a new column has to be added here, and so be checked for what it says about a parent
        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        await SingleEntryAsync();
        List<string> columns = await DbContext.Database.SqlQuery<string>($"""
            SELECT column_name::text AS "Value" FROM information_schema.columns WHERE table_name = 'search_log_entries'
            """).ToListAsync();
        columns.Should().BeEquivalentTo(
            "id", "search_id", "searched_at_utc", "city_id", "category", "district_ids", "amenity_ids", "ages", "children",
            "adults", "own_cake", "own_food", "price_per_child_from", "price_per_child_to", "budget", "has_text", "language",
            "result_count");
    }

    [Fact]
    public async Task LogSearch_ShouldReplaceTheEntryButKeepItsIdAndTime_WhenTheSearchIsRefined()
    {
        // Arrange
        Guid searchId = Guid.NewGuid();
        string district = await DbContext.Districts.Select(d => d.Slug).FirstAsync();
        await LogAsync(new
        {
            searchId,
            city = CitySlug,
            category = "Venue",
            children = 20,
            adults = 15,
            ages = new[] { "UpTo3" },
            districts = new[] { district },
            ownCake = true,
            ownFood = true,
            pricePerChildFrom = 800,
            pricePerChildTo = 2000,
            budget = 30_000,
            hasText = true,
            language = "en",
            resultCount = 9
        });
        SearchLogEntry first = await SingleEntryAsync();

        // Act
        await LogAsync(Minimal(searchId, resultCount: 4));

        // Assert
        SearchLogEntry refined = await SingleEntryAsync();
        refined.Id.Should().Be(first.Id);
        refined.SearchedAtUtc.Should().Be(first.SearchedAtUtc);
        refined.Should().BeEquivalentTo(new
        {
            SearchId = searchId,
            first.CityId,
            DistrictIds = Array.Empty<Guid>(),
            Ages = Array.Empty<AgeGroup>(),
            Children = (int?)null,
            Adults = (int?)null,
            OwnCake = false,
            OwnFood = false,
            PricePerChildFrom = (decimal?)null,
            PricePerChildTo = (decimal?)null,
            Budget = (decimal?)null,
            HasText = false,
            Language = Language.Sr,
            ResultCount = 4
        });
    }

    [Fact]
    public async Task LogSearch_ShouldAddAnEntry_WhenTheSearchIdIsNew()
    {
        // Act
        await LogAsync(Minimal(Guid.NewGuid()));
        await LogAsync(Minimal(Guid.NewGuid()));

        // Assert
        (await DbContext.SearchLogEntries.CountAsync()).Should().Be(2);
    }

    [Fact]
    public async Task LogSearch_ShouldKeepOneEntry_WhenCallsForOneSearchArriveTogether()
    {
        // Arrange
        Guid searchId = Guid.NewGuid();

        // Act
        await Task.WhenAll(Enumerable.Range(1, 8).Select(i => LogAsync(Minimal(searchId, resultCount: i))));

        // Assert
        await SingleEntryAsync();
    }

    [Fact]
    public async Task LogSearch_ShouldKeepASearchThatFoundNothing_WhenItsIdIsSentAgain()
    {
        // Arrange
        Guid searchId = Guid.NewGuid();
        await LogAsync(Minimal(searchId, resultCount: 0, children: 40));

        // Act
        await LogAsync(Minimal(searchId, resultCount: 5, children: 20));
        await LogAsync(Minimal(Guid.NewGuid(), resultCount: 5, children: 20));

        // Assert
        List<SearchLogEntry> entries = await DbContext.SearchLogEntries.AsNoTracking().ToListAsync();
        entries.Select(e => (e.Children, e.ResultCount)).Should().BeEquivalentTo([(40, 0), (20, 5)]);
    }

    [Fact]
    public async Task LogSearch_ShouldKeepARefinedSearchThatNowFindsNothing()
    {
        // Arrange
        Guid searchId = Guid.NewGuid();
        await LogAsync(Minimal(searchId, resultCount: 5, children: 20));

        // Act
        await LogAsync(Minimal(searchId, resultCount: 0, children: 40));
        await LogAsync(Minimal(searchId, resultCount: 5, children: 20));

        // Assert
        SearchLogEntry entry = await SingleEntryAsync();
        entry.Children.Should().Be(40);
        entry.ResultCount.Should().Be(0);
    }

    [Theory]
    [InlineData("""{ "resultCount": -1 }""", HttpStatusCode.BadRequest, "General.Validation")]
    [InlineData("""{ "searchId": "00000000-0000-0000-0000-000000000000" }""", HttpStatusCode.BadRequest, "General.Validation")]
    [InlineData("""{ "children": 0 }""", HttpStatusCode.BadRequest, "General.Validation")]
    [InlineData("""{ "children": 20, "budget": 10000000000 }""", HttpStatusCode.BadRequest, "General.Validation")]
    [InlineData("""{ "city": "novi\u0000sad" }""", HttpStatusCode.BadRequest, "General.Validation")]
    [InlineData("""{ "language": "fr" }""", HttpStatusCode.BadRequest, "General.BadRequest")]
    [InlineData("""{ "city": "beograd" }""", HttpStatusCode.NotFound, "Search.CategoryNotOpen")]
    [InlineData("""{ "category": "Cakes" }""", HttpStatusCode.NotFound, "Search.CategoryNotOpen")]
    [InlineData("""{ "districts": ["nepostojeci"] }""", HttpStatusCode.BadRequest, "Search.UnknownDistrict")]
    [InlineData("""{ "districts": [null] }""", HttpStatusCode.BadRequest, "Search.UnknownDistrict")]
    [InlineData("""{ "amenities": ["nepostojeca"] }""", HttpStatusCode.BadRequest, "Search.UnknownAmenity")]
    public async Task LogSearch_ShouldStoreAndChangeNothing_WhenTheSearchIsInvalid(
        string changes, HttpStatusCode statusCode, string errorCode)
    {
        // Arrange
        Guid searchId = Guid.NewGuid();
        await LogAsync(Minimal(searchId, resultCount: 3, children: 12));
        Dictionary<string, object?> known = ToBody(searchId, changes);
        Dictionary<string, object?> unknown = ToBody(Guid.NewGuid(), changes);

        // Act
        HttpResponseMessage[] responses =
        [
            await HttpClient.PostAsJsonAsync(Path, known),
            await HttpClient.PostAsJsonAsync(Path, unknown)
        ];

        // Assert
        foreach (HttpResponseMessage response in responses)
        {
            response.StatusCode.Should().Be(statusCode);
            (await response.Content.ReadFromJsonAsync<ProblemDetails>())!.Title.Should().Be(errorCode);
        }

        SearchLogEntry entry = await SingleEntryAsync();
        entry.Children.Should().Be(12);
        entry.ResultCount.Should().Be(3);
    }

    [Fact]
    public async Task LogSearch_ShouldTreatNullListsAsNotChosen()
    {
        // Act
        await LogAsync(ToBody(Guid.NewGuid(), """{ "ages": null, "districts": null, "amenities": null }"""));

        // Assert
        (await SingleEntryAsync()).DistrictIds.Should().BeEmpty();
    }

    [Fact]
    public async Task LogSearch_ShouldReturn429_WhenRateLimitExceeded()
    {
        // Arrange
        const int permitLimit = 3;

        await using WebApplicationFactory<Program> limitedFactory = _factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
                services.PostConfigure<SearchLogRateLimitOptions>(options => options.PermitLimit = permitLimit)));
        using HttpClient client = limitedFactory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("http://localhost/api/")
        });
        client.DefaultRequestHeaders.Add("User-Agent", BrowserUserAgent);

        // Act
        List<HttpStatusCode> statusCodes = [];
        for (int i = 0; i < permitLimit + 1; i++)
        {
            statusCodes.Add((await client.PostAsJsonAsync(Path, Minimal(Guid.NewGuid()))).StatusCode);
        }

        // Assert
        statusCodes.Take(permitLimit).Should().OnlyContain(s => s == HttpStatusCode.NoContent);
        statusCodes.Last().Should().Be(HttpStatusCode.TooManyRequests);
    }

    private static object Minimal(Guid searchId, int resultCount = 3, int? children = null) =>
        new { searchId, city = CitySlug, category = "Venue", children, hasText = false, language = "sr", resultCount };

    /// <summary>A valid body with some values replaced.</summary>
    private static Dictionary<string, object?> ToBody(Guid searchId, string changes)
    {
        Dictionary<string, object?> body = new()
        {
            ["searchId"] = searchId,
            ["city"] = CitySlug,
            ["category"] = "Venue",
            ["hasText"] = false,
            ["language"] = "sr",
            ["resultCount"] = 8
        };
        foreach ((string name, object? value) in System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, object?>>(changes)!)
        {
            body[name] = value;
        }

        return body;
    }

    private async Task LogAsync(object body)
    {
        HttpResponseMessage response = await HttpClient.PostAsJsonAsync(Path, body);
        response.StatusCode.Should().Be(HttpStatusCode.NoContent, await response.Content.ReadAsStringAsync());
    }

    private Task<SearchLogEntry> SingleEntryAsync() => DbContext.SearchLogEntries.AsNoTracking().SingleAsync();
}
