using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AwesomeAssertions;
using KidsPartyVenue.API.Extensions;
using KidsPartyVenue.Application.Abstractions.Search;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Lookups;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Infrastructure.Search;
using KidsPartyVenue.IntegrationTests.Abstractions;
using KidsPartyVenue.IntegrationTests.Storage;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.IntegrationTests.Search;

/// <summary>Parses for Novi Sad, the city the seed opens. Each test uses a text of its own, because results are cached.</summary>
public sealed class ParseSearchTests : BaseIntegrationTest, IClassFixture<ParseSearchFixture>
{
    private const string Path = "providers/search/parse";
    private const string CitySlug = "novi-sad";

    private readonly IntegrationTestWebAppFactory _factory;
    private readonly ParseSearchFixture _fixture;
    private readonly FakeVenueQueryParser _parser;
    private readonly HttpClient _client;
    private readonly string _text = $"15 dece {Guid.NewGuid()}";

    public ParseSearchTests(IntegrationTestWebAppFactory factory, ParseSearchFixture fixture) : base(factory)
    {
        _factory = factory;
        _fixture = fixture;
        _parser = fixture.Parser;
        _parser.Queries.Clear();
        _parser.Answer = new ParsedVenueQuery();
        _client = CreateClient(fixture.Api);
    }

    [Fact]
    public async Task ParseSearch_ShouldReturnFilters_UnderTheNamesOfTheSearch()
    {
        // Arrange
        string text = $"{_text}, subota popodne";
        _parser.Answer = new ParsedVenueQuery
        {
            Children = 15,
            Adults = 10,
            Ages = [AgeGroup.From4To6],
            Districts = ["liman", "nowhere"],
            Amenities = ["parking"],
            OwnCake = true,
            OwnFood = true,
            PricePerChildFrom = 800,
            PricePerChildTo = 1_500,
            Budget = 20_000,
            NotUnderstood = ["subota popodne", "made up"]
        };

        // Act
        string json = await ParseAsync(text);

        // Assert
        ShouldBeJson(json, """
            {
              "filters": {
                "children": 15, "adults": 10, "ages": ["From4To6"], "districts": ["liman"], "amenities": ["parking"],
                "ownCake": true, "ownFood": true, "pricePerChildFrom": 800, "pricePerChildTo": 1500, "budget": 20000
              },
              "notUnderstood": ["subota popodne"]
            }
            """);
    }

    [Fact]
    public async Task ParseSearch_ShouldReturnEmptyFilters_WhenNothingIsUsable()
    {
        // Act
        string json = await ParseAsync(_text);

        // Assert
        ShouldBeJson(json, """
            {
              "filters": {
                "children": null, "adults": null, "ages": [], "districts": [], "amenities": [], "ownCake": false,
                "ownFood": false, "pricePerChildFrom": null, "pricePerChildTo": null, "budget": null
              },
              "notUnderstood": []
            }
            """);
    }

    [Theory]
    [InlineData("sr", Language.Sr, "Liman", "Dvorište")]
    [InlineData("ru", Language.Ru, "Лиман", "Открытая площадка")]
    public async Task ParseSearch_ShouldGiveTheParserOnlyTheTextAndTheLookups(
        string code, Language language, string district, string amenity)
    {
        // Arrange
        List<string> districts = await DbContext.Districts
            .Where(d => DbContext.Cities.Any(c => c.Id == d.CityId && c.Slug == CitySlug)).Select(d => d.Slug).ToListAsync();
        List<string> amenities = await DbContext.Amenities.Select(a => a.Slug).ToListAsync();

        // Act
        await ParseAsync(_text, code);

        // Assert
        VenueQueryText query = _parser.Queries.Should().ContainSingle().Subject;
        query.Text.Should().Be(_text);
        query.Language.Should().Be(language);
        query.Districts.Select(d => d.Slug).Should().BeEquivalentTo(districts);
        query.Districts.Should().Contain(new VenueQueryOption("liman", district));
        query.Amenities.Select(a => a.Slug).Should().BeEquivalentTo(amenities);
        query.Amenities.Should().Contain(new VenueQueryOption("dvoriste", amenity));
    }

    [Fact]
    public async Task ParseSearch_ShouldAnswerFromTheCache_WhenOnlyCaseAndSpacesDiffer()
    {
        // Arrange
        _parser.Answer = new ParsedVenueQuery { Children = 15, Ages = [AgeGroup.UpTo3] };

        // Act
        string first = await ParseAsync(_text);
        string second = await ParseAsync($"  {_text.ToUpperInvariant().Replace(" ", "  ")}");

        // Assert
        second.Should().Be(first);
        _parser.Queries.Should().ContainSingle();
    }

    [Fact]
    public async Task ParseSearch_ShouldAskAgain_WhenLanguageOrTextDiffers()
    {
        // Act
        await ParseAsync(_text);
        await ParseAsync(_text, "ru");
        await ParseAsync($"{_text}!");

        // Assert
        _parser.Queries.Should().HaveCount(3);
    }

    [Fact]
    public async Task ParseSearch_ShouldAskAgain_WhenLookupsChanged()
    {
        // Arrange
        await ParseAsync(_text);

        // Act
        await _fixture.Api.Services.GetRequiredService<ICacheService>().RemoveByTagAsync(LookupsCache.Tag);
        await ParseAsync(_text);

        // Assert
        _parser.Queries.Should().HaveCount(2);
    }

    [Fact]
    public async Task ParseSearch_ShouldNotCache_WhenSomethingWasNotUnderstood()
    {
        // Arrange
        _parser.Answer = new ParsedVenueQuery { Children = 15, NotUnderstood = [_text] };

        // Act
        await ParseAsync(_text);
        await ParseAsync(_text);

        // Assert
        _parser.Queries.Should().HaveCount(2);
    }

    [Fact]
    public async Task ParseSearch_ShouldReturn503AndNotCache_WhenParserFails()
    {
        // Arrange
        _parser.Answer = Result.Failure<ParsedVenueQuery>(SearchErrors.ParsingFailed);

        // Act
        HttpResponseMessage failed = await PostAsync(new { city = CitySlug, category = "Venue", text = _text });
        _parser.Answer = new ParsedVenueQuery { Children = 15 };
        string json = await ParseAsync(_text);

        // Assert
        await ShouldFailWith(failed, HttpStatusCode.ServiceUnavailable, "Search.ParsingFailed");
        json.Should().Contain("\"children\":15");
    }

    [Fact]
    public async Task ParseSearch_ShouldReturn503_WhenThereIsNoApiKey()
    {
        // Act: the shared API has the real parser and no key
        HttpResponseMessage response =
            await HttpClient.PostAsJsonAsync(Path, new { city = CitySlug, category = "Venue", text = _text });

        // Assert
        await ShouldFailWith(response, HttpStatusCode.ServiceUnavailable, "Search.ParsingFailed");
    }

    [Theory]
    [InlineData("beograd", "Venue", "15 dece", HttpStatusCode.NotFound, "Search.CategoryNotOpen")]
    [InlineData("nowhere", "Venue", "15 dece", HttpStatusCode.NotFound, "Search.CategoryNotOpen")]
    [InlineData(CitySlug, "Cakes", "15 dece", HttpStatusCode.NotFound, "Search.CategoryNotOpen")]
    [InlineData(CitySlug, "Venue", " ", HttpStatusCode.BadRequest, "General.Validation")]
    [InlineData(CitySlug, "Venue", "15\0dece", HttpStatusCode.BadRequest, "General.Validation")]
    [InlineData(CitySlug, "Nothing", "15 dece", HttpStatusCode.BadRequest, "General.BadRequest")]
    public async Task ParseSearch_ShouldFailWithoutAskingTheParser_WhenRequestIsWrong(
        string city, string category, string text, HttpStatusCode statusCode, string errorCode)
    {
        // Act
        HttpResponseMessage response = await PostAsync(new { city, category, text });

        // Assert
        await ShouldFailWith(response, statusCode, errorCode);
        _parser.Queries.Should().BeEmpty();
    }

    [Fact]
    public async Task ParseSearch_ShouldReturn400_WhenTextIsTooLong()
    {
        // Act
        HttpResponseMessage response =
            await PostAsync(new { city = CitySlug, category = "Venue", text = new string('a', 301) });

        // Assert
        await ShouldFailWith(response, HttpStatusCode.BadRequest, "General.Validation");
        _parser.Queries.Should().BeEmpty();
    }

    [Fact]
    public async Task ParseSearch_ShouldReturn429_WhenRateLimitExceeded()
    {
        // Arrange
        const int permitLimit = 3;

        await using WebApplicationFactory<Program> limitedApi = _fixture.Api.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
                services.PostConfigure<ParseSearchRateLimitOptions>(options => options.PermitLimit = permitLimit)));
        using HttpClient client = CreateClient(limitedApi);

        // Act
        List<HttpStatusCode> statusCodes = [];
        for (int i = 0; i < permitLimit + 1; i++)
        {
            statusCodes.Add((await client.PostAsJsonAsync(Path, new { city = CitySlug, category = "Venue", text = _text })).StatusCode);
        }

        HttpResponseMessage logged = await client.PostAsJsonAsync("providers/search/log", new
        {
            searchId = Guid.NewGuid(), city = CitySlug, category = "Venue", hasText = false, language = "sr", resultCount = 1
        });

        // Assert
        statusCodes.Take(permitLimit).Should().OnlyContain(s => s == HttpStatusCode.OK);
        statusCodes.Last().Should().Be(HttpStatusCode.TooManyRequests);
        logged.StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    [Theory]
    [InlineData(HttpStatusCode.OK, HttpStatusCode.OK)]
    [InlineData(HttpStatusCode.BadRequest, HttpStatusCode.ServiceUnavailable)]
    public async Task ParseSearch_ShouldNotLogTheText(HttpStatusCode modelStatusCode, HttpStatusCode statusCode)
    {
        // Arrange: the real parser, with Anthropic's API replaced by one that repeats the text
        const string name = "Petar Petrović";
        string answer = $$"""
            {
              "children": 15, "adults": null, "ages": [], "districts": [], "amenities": [], "ownCake": false, "ownFood": false,
              "pricePerChildFrom": null, "pricePerChildTo": null, "budget": null, "notUnderstood": ["{{name}}"]
            }
            """;
        var handler = new StubHttpHandler(() => new HttpResponseMessage(modelStatusCode)
        {
            Content = JsonContent.Create<object>(modelStatusCode == HttpStatusCode.OK
                ? new
                {
                    stop_reason = "end_turn",
                    content = new[] { new { type = "text", text = answer } },
                    usage = new { input_tokens = 1, output_tokens = 1 }
                }
                : new { type = "error", error = new { type = "invalid_request_error", message = name } })
        });
        List<(LogLevel Level, string Message, Exception? Exception)> logs = [];
        await using WebApplicationFactory<Program> api = _factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
            {
                services.AddSingleton<ILoggerFactory>(new ListLoggerFactory(logs));
                services.AddSingleton(Options.Create(new AnthropicOptions { ApiKey = "the-key", Model = "the-model" }));
                services.AddHttpClient(nameof(AnthropicVenueQueryParser)).ConfigurePrimaryHttpMessageHandler(() => handler);
            }));
        using HttpClient client = CreateClient(api);

        // Act
        HttpResponseMessage response =
            await client.PostAsJsonAsync(Path, new { city = CitySlug, category = "Venue", text = $"15 dece, {name}" });

        // Assert
        response.StatusCode.Should().Be(statusCode);
        handler.Requests.Should().ContainSingle();
        List<string> entries;
        lock (logs)
        {
            entries = [.. logs.Select(l => $"{l.Message} {l.Exception}")];
        }

        entries.Should().Contain(e => e.StartsWith("Search text sent to the-model"));
        entries.Should().NotContain(e => e.Contains("Petar") || e.Contains("15 dece"));
    }

    private static HttpClient CreateClient(WebApplicationFactory<Program> api)
    {
        HttpClient client = api.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("http://localhost/api/") });
        client.DefaultRequestHeaders.Add("User-Agent", BrowserUserAgent);

        return client;
    }

    private async Task<string> ParseAsync(string text, string language = "sr")
    {
        HttpResponseMessage response = await PostAsync(new { city = CitySlug, category = "Venue", text }, language);
        string json = await response.Content.ReadAsStringAsync();
        response.StatusCode.Should().Be(HttpStatusCode.OK, json);

        return json;
    }

    private async Task<HttpResponseMessage> PostAsync(object body, string language = "sr")
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, Path) { Content = JsonContent.Create(body) };
        request.Headers.Add("Accept-Language", language);

        return await _client.SendAsync(request);
    }

    private static void ShouldBeJson(string json, string expected) =>
        JsonElement.DeepEquals(JsonElement.Parse(json), JsonElement.Parse(expected)).Should().BeTrue(json);

    private static async Task ShouldFailWith(HttpResponseMessage response, HttpStatusCode statusCode, string errorCode)
    {
        response.StatusCode.Should().Be(statusCode);
        (await response.Content.ReadFromJsonAsync<ProblemDetails>())!.Title.Should().Be(errorCode);
    }
}
