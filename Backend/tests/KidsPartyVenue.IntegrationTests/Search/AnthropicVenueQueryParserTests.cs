using System.Net;
using System.Text;
using System.Text.Json;
using AwesomeAssertions;
using KidsPartyVenue.Application.Abstractions.Search;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Infrastructure.Search;
using KidsPartyVenue.IntegrationTests.Storage;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using NSubstitute;

namespace KidsPartyVenue.IntegrationTests.Search;

/// <summary>With Anthropic's API replaced, so no test costs money. Needs no database.</summary>
public sealed class AnthropicVenueQueryParserTests
{
    private const string Text = "15 dece, Petar 0641234567";
    private const string Leftover = "Petar 0641234567";

    private const string Answer = """
        {
          "children": 15, "adults": null, "ages": ["From4To6"], "districts": ["liman"], "amenities": [], "ownCake": true,
          "ownFood": false, "pricePerChildFrom": null, "pricePerChildTo": null, "budget": 20000,
          "notUnderstood": ["Petar 0641234567"]
        }
        """;

    private static readonly VenueQueryText Query = new(
        Text, Language.Sr, [new VenueQueryOption("liman", "Liman")], [new VenueQueryOption("parking", "Parking")]);

    private readonly List<(LogLevel Level, string Message, Exception? Exception)> _logs = [];

    [Fact]
    public async Task Parse_ShouldReturnTheAnswer()
    {
        // Arrange
        var handler = new StubHttpHandler(() => Respond(Message(Answer)));

        // Act
        Result<ParsedVenueQuery> result = await CreateParser(handler).ParseAsync(Query);

        // Assert
        result.Value.Should().BeEquivalentTo(new ParsedVenueQuery
        {
            Children = 15,
            Ages = [AgeGroup.From4To6],
            Districts = ["liman"],
            OwnCake = true,
            Budget = 20_000,
            NotUnderstood = [Leftover]
        });
    }

    [Fact]
    public async Task Parse_ShouldSendTheTextApartFromTheInstructions()
    {
        // Arrange
        var handler = new StubHttpHandler(() => Respond(Message(Answer)));

        // Act
        await CreateParser(handler).ParseAsync(Query);

        // Assert
        StubHttpRequest request = handler.Requests.Should().ContainSingle().Subject;
        request.Url.Should().Be("https://api.anthropic.com/v1/messages");
        request.Headers["Authorization"].Should().Be("Bearer the-key");

        JsonElement body = JsonElement.Parse(request.Body);
        body.GetProperty("model").GetString().Should().Be("the-model");
        body.GetProperty("output_config").GetProperty("effort").GetString().Should().Be("low");
        body.GetProperty("output_config").GetProperty("format").GetProperty("type").GetString().Should().Be("json_schema");
        string system = body.GetProperty("system").GetString()!;
        system.Should().Contain("liman: Liman").And.Contain("parking: Parking").And.NotContain(Text);
        body.GetProperty("messages").EnumerateArray().Should().ContainSingle()
            .Which.GetProperty("content").GetString().Should().Be(Text);
    }

    [Fact]
    public async Task Parse_ShouldDropOnlyTheCount_WhenItIsNotAPossibleNumber()
    {
        // Arrange
        string answer = Answer.Replace("\"children\": 15", "\"children\": 99999999999");

        // Act
        Result<ParsedVenueQuery> result = await CreateParser(new StubHttpHandler(() => Respond(Message(answer)))).ParseAsync(Query);

        // Assert
        result.Value.Children.Should().BeNull();
        result.Value.Budget.Should().Be(20_000);
    }

    [Theory]
    [InlineData(Answer, "refusal", "Refused")]
    [InlineData(Answer, "max_tokens", "Incomplete")]
    [InlineData(Answer, "schema_enforcement_failed", "Incomplete")]
    [InlineData("""{ "children": 15, "not""", "end_turn", "Invalid")]
    [InlineData("""{ "children": 15 }""", "end_turn", "Invalid")]
    [InlineData("null", "end_turn", "Invalid")]
    [InlineData("Petar 0641234567", "end_turn", "Invalid")]
    public async Task Parse_ShouldFail_WhenTheAnswerIsUnusable(string answer, string stopReason, string outcome)
    {
        // Arrange
        var handler = new StubHttpHandler(() => Respond(Message(answer, stopReason)));

        // Act
        Result<ParsedVenueQuery> result = await CreateParser(handler).ParseAsync(Query);

        // Assert
        ShouldHaveFailed(result, outcome);
        _logs.Single().Message.Should().Contain("1000 input and 200 output tokens");
    }

    [Theory]
    [InlineData("\"ages\": [\"From4To6\"]", "\"ages\": [\"From5To6\"]")]
    [InlineData("\"ages\": [\"From4To6\"]", "\"ages\": null")]
    [InlineData("\"ownCake\": true", "\"ownCake\": \"yes\"")]
    [InlineData("\"budget\": 20000", "\"budget\": \"20000\"")]
    public async Task Parse_ShouldFail_WhenAValueHasTheWrongShape(string value, string wrong)
    {
        // Arrange
        var handler = new StubHttpHandler(() => Respond(Message(Answer.Replace(value, wrong))));

        // Act
        Result<ParsedVenueQuery> result = await CreateParser(handler).ParseAsync(Query);

        // Assert
        ShouldHaveFailed(result, "Invalid");
    }

    [Theory]
    [InlineData(HttpStatusCode.BadRequest)]
    [InlineData(HttpStatusCode.Unauthorized)]
    [InlineData(HttpStatusCode.TooManyRequests)]
    [InlineData(HttpStatusCode.InternalServerError)]
    [InlineData((HttpStatusCode)529)]
    public async Task Parse_ShouldFailWithoutARetry_WhenTheApiAnswersWithAnError(HttpStatusCode statusCode)
    {
        // Arrange
        var handler = new StubHttpHandler(() => Respond(
            new { type = "error", error = new { type = "some_error", message = $"Could not read: {Text}" } }, statusCode));

        // Act
        Result<ParsedVenueQuery> result = await CreateParser(handler).ParseAsync(Query);

        // Assert
        ShouldHaveFailed(result, "Failed");
        handler.Requests.Should().ContainSingle();
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("""{ "stop_reason": "end_turn", "usage": { "input_tokens": 1, "output_tokens": 1 } }""")]
    [InlineData("""{ "stop_reason": "end_turn", "content": [{ "type": "text" }], "usage": { "input_tokens": 1, "output_tokens": 1 } }""")]
    [InlineData("""{ "stop_reason": "end_turn", "content": [], "usage": { "input_tokens": 1, "output_tokens": 1 } }""")]
    [InlineData("""{ "stop_reason": "end_turn", "content": [] }""")]
    public async Task Parse_ShouldFail_WhenTheApiLeavesSomethingOut(string body)
    {
        // Arrange
        var handler = new StubHttpHandler(() => Respond(JsonElement.Parse(body)));

        // Act
        Result<ParsedVenueQuery> result = await CreateParser(handler).ParseAsync(Query);

        // Assert
        ShouldHaveFailed(result, "Invalid");
    }

    [Fact]
    public async Task Parse_ShouldFail_WhenTheApiCannotBeReached()
    {
        // Arrange
        var handler = new StubHttpHandler(() => throw new HttpRequestException($"No route for {Text}"));

        // Act
        Result<ParsedVenueQuery> result = await CreateParser(handler).ParseAsync(Query);

        // Assert
        ShouldHaveFailed(result, "Failed");
        handler.Requests.Should().ContainSingle();
    }

    [Fact]
    public async Task Parse_ShouldFail_WhenTheModelTakesTooLong()
    {
        // Act
        Result<ParsedVenueQuery> result =
            await CreateParser(new HangingHttpHandler(), timeoutSeconds: 1).ParseAsync(Query).WaitAsync(TimeSpan.FromSeconds(10));

        // Assert
        ShouldHaveFailed(result, "TimedOut");
    }

    [Fact]
    public async Task Parse_ShouldStop_WhenTheParentLeaves()
    {
        // Arrange
        using var cancellation = new CancellationTokenSource(TimeSpan.FromMilliseconds(200));

        // Act
        Func<Task> act = () => CreateParser(new HangingHttpHandler(), timeoutSeconds: 30).ParseAsync(Query, cancellation.Token);

        // Assert
        await act.Should().ThrowAsync<OperationCanceledException>();
        _logs.Should().ContainSingle().Which.Message.Should().StartWith("Search text sent to the-model: Cancelled in ");
    }

    [Theory]
    [InlineData("")]
    [InlineData(" ")]
    public async Task Parse_ShouldFailWithoutACall_WhenThereIsNoKey(string apiKey)
    {
        // Arrange
        var handler = new StubHttpHandler(() => Respond(Message(Answer)));

        // Act
        Result<ParsedVenueQuery> result = await CreateParser(handler, apiKey: apiKey).ParseAsync(Query);

        // Assert
        result.Error.Should().Be(SearchErrors.ParsingFailed);
        handler.Requests.Should().BeEmpty();
    }

    [Fact]
    public async Task Parse_ShouldLogTheCallWithoutTheText()
    {
        // Act
        await CreateParser(new StubHttpHandler(() => Respond(Message(Answer)))).ParseAsync(Query);

        // Assert
        (LogLevel level, string message, Exception? exception) = _logs.Should().ContainSingle().Subject;
        level.Should().Be(LogLevel.Information);
        exception.Should().BeNull();
        // 1,000 tokens at 2 dollars and 200 at 10 dollars a million
        message.Should().StartWith("Search text sent to the-model: Parsed in ")
            .And.Contain("1000 input and 200 output tokens, about 0.004 USD")
            .And.NotContain("Petar").And.NotContain("15 dece");
    }

    [Theory]
    [InlineData("", 1)]
    [InlineData("the-key", 0)]
    public async Task Startup_ShouldWarnOnce_WhenThereIsNoKey(string apiKey, int warnings)
    {
        // Arrange
        var warning = new ParsingDisabledWarning(CreateOptions(apiKey), new ListLogger<ParsingDisabledWarning>(_logs));

        // Act
        await warning.StartAsync(CancellationToken.None);

        // Assert
        _logs.Count(l => l.Level == LogLevel.Warning).Should().Be(warnings);
    }

    private void ShouldHaveFailed(Result<ParsedVenueQuery> result, string outcome)
    {
        result.IsFailure.Should().BeTrue();
        result.Error.Should().Be(SearchErrors.ParsingFailed);

        (LogLevel level, string message, Exception? exception) = _logs.Should().ContainSingle().Subject;
        level.Should().Be(LogLevel.Warning);
        message.Should().StartWith($"Search text sent to the-model: {outcome} in ").And.NotContain("Petar").And.NotContain("15 dece");
        exception.Should().BeNull("its message could quote the text");
    }

    private AnthropicVenueQueryParser CreateParser(HttpMessageHandler handler, string apiKey = "the-key", int timeoutSeconds = 5)
    {
        IHttpClientFactory httpClientFactory = Substitute.For<IHttpClientFactory>();
        httpClientFactory.CreateClient(Arg.Any<string>()).Returns(_ => new HttpClient(handler, disposeHandler: false));

        return new AnthropicVenueQueryParser(
            httpClientFactory, CreateOptions(apiKey, timeoutSeconds), new ListLogger<AnthropicVenueQueryParser>(_logs));
    }

    private static IOptions<AnthropicOptions> CreateOptions(string apiKey, int timeoutSeconds = 5) =>
        Options.Create(new AnthropicOptions
        {
            ApiKey = apiKey,
            Model = "the-model",
            TimeoutSeconds = timeoutSeconds,
            InputPricePerMillion = 2,
            OutputPricePerMillion = 10
        });

    private static object Message(string answer, string stopReason = "end_turn") => new
    {
        id = "msg_1",
        type = "message",
        role = "assistant",
        model = "the-model",
        content = new object[]
        {
            new { type = "thinking", thinking = "", signature = "signature" },
            new { type = "text", text = answer }
        },
        stop_reason = stopReason,
        stop_sequence = (string?)null,
        usage = new { input_tokens = 1000, output_tokens = 200 }
    };

    private static HttpResponseMessage Respond(object body, HttpStatusCode statusCode = HttpStatusCode.OK) => new(statusCode)
    {
        Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json")
    };

    /// <summary>Never answers.</summary>
    private sealed class HangingHttpHandler : HttpMessageHandler
    {
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            await Task.Delay(Timeout.Infinite, cancellationToken);

            throw new InvalidOperationException();
        }
    }
}
