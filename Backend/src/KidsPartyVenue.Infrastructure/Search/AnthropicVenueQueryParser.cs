using System.Diagnostics;
using Anthropic;
using Anthropic.Models.Messages;
using KidsPartyVenue.Application.Abstractions.Search;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Providers;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.Infrastructure.Search;

/// <summary>Asks a Claude model. The text and the answer are never logged, because parents may write names or phone numbers.</summary>
internal sealed class AnthropicVenueQueryParser(
    IHttpClientFactory httpClientFactory,
    IOptions<AnthropicOptions> options,
    ILogger<AnthropicVenueQueryParser> logger) : IVenueQueryParser
{
    /// <summary>Far more than an answer needs, because the model's thinking counts too. The timeout ends a runaway answer.</summary>
    private const int MaxTokens = 4_000;

    public async Task<Result<ParsedVenueQuery>> ParseAsync(VenueQueryText query, CancellationToken cancellationToken = default)
    {
        if (!options.Value.IsEnabled)
        {
            return Result.Failure<ParsedVenueQuery>(SearchErrors.ParsingFailed);
        }

        long startedAt = Stopwatch.GetTimestamp();
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(options.Value.TimeoutSeconds));

        // Nothing but a cancellation may escape, and only an exception's type is logged: its message could quote the text
        Message message;
        try
        {
            message = await SendAsync(query, timeout.Token);
        }
        catch (Exception) when (cancellationToken.IsCancellationRequested)
        {
            Log(LogLevel.Information, ParseOutcome.Cancelled, startedAt);
            throw new OperationCanceledException(cancellationToken);
        }
        catch (Exception exception)
        {
            ParseOutcome failure = timeout.IsCancellationRequested ? ParseOutcome.TimedOut : ParseOutcome.Failed;
            Log(LogLevel.Warning, failure, startedAt, exceptionType: exception.GetType().Name);

            return Result.Failure<ParsedVenueQuery>(SearchErrors.ParsingFailed);
        }

        try
        {
            // The SDK checks a field only when it is read, so each of these can throw
            long inputTokens = message.Usage.InputTokens;
            long outputTokens = message.Usage.OutputTokens;
            (ParseOutcome outcome, ParsedVenueQuery? parsed) = Read(message);
            Log(parsed is null ? LogLevel.Warning : LogLevel.Information, outcome, startedAt, inputTokens, outputTokens);

            return parsed is null ? Result.Failure<ParsedVenueQuery>(SearchErrors.ParsingFailed) : parsed;
        }
        catch (Exception exception)
        {
            Log(LogLevel.Warning, ParseOutcome.Invalid, startedAt, exceptionType: exception.GetType().Name);

            return Result.Failure<ParsedVenueQuery>(SearchErrors.ParsingFailed);
        }
    }

    private async Task<Message> SendAsync(VenueQueryText query, CancellationToken cancellationToken)
    {
        using HttpClient httpClient = httpClientFactory.CreateClient(nameof(AnthropicVenueQueryParser));
        var client = new AnthropicClient
        {
            ApiKey = options.Value.ApiKey,
            HttpClient = httpClient,
            // A retry would outlast the timeout
            MaxRetries = 0
        };

        return await client.Messages.Create(
            new MessageCreateParams
            {
                Model = options.Value.Model,
                MaxTokens = MaxTokens,
                System = VenueQueryPrompt.Create(query),
                Messages = [new UserMessageParam { Content = query.Text }],
                OutputConfig = new OutputConfig
                {
                    Effort = Effort.Low,
                    Format = new JsonOutputFormat { Schema = VenueQueryAnswer.Schema }
                }
            },
            cancellationToken);
    }

    private static (ParseOutcome Outcome, ParsedVenueQuery? Parsed) Read(Message message)
    {
        if (message.StopReason == "refusal")
        {
            return (ParseOutcome.Refused, null);
        }

        if (message.StopReason != "end_turn")
        {
            return (ParseOutcome.Incomplete, null);
        }

        // Thinking comes before the answer
        string? json = message.Content.Select(block => block.Value).OfType<TextBlock>().LastOrDefault()?.Text;
        ParsedVenueQuery? parsed = json is null ? null : VenueQueryAnswer.Read(json);

        return (parsed is null ? ParseOutcome.Invalid : ParseOutcome.Parsed, parsed);
    }

    private void Log(
        LogLevel level,
        ParseOutcome outcome,
        long startedAt,
        long inputTokens = 0,
        long outputTokens = 0,
        string? exceptionType = null) =>
        logger.Log(
            level,
            "Search text sent to {Model}: {Outcome} in {DurationMs} ms, {InputTokens} input and {OutputTokens} output tokens, about {EstimatedCostUsd} USD {ExceptionType}",
            options.Value.Model,
            outcome,
            (long)Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds,
            inputTokens,
            outputTokens,
            options.Value.EstimateCost(inputTokens, outputTokens),
            exceptionType);
}
