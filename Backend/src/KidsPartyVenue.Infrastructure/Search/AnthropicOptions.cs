using System.ComponentModel.DataAnnotations;

namespace KidsPartyVenue.Infrastructure.Search;

public sealed class AnthropicOptions
{
    public const string SectionName = "Anthropic";

    /// <summary>Without it, searching in the parent's own words is turned off and the rest of the site works.</summary>
    public string ApiKey { get; init; } = string.Empty;

    [Required] public string Model { get; init; } = string.Empty;

    /// <summary>How long the parent waits at most; there is no second try.</summary>
    [Range(1, 60)] public int TimeoutSeconds { get; init; } = 5;

    /// <summary>In US dollars for a million tokens, for the cost in the log. Change it together with the model.</summary>
    [Range(0, 1000)] public decimal InputPricePerMillion { get; init; }

    /// <summary>In US dollars for a million tokens, for the cost in the log. Change it together with the model.</summary>
    [Range(0, 1000)] public decimal OutputPricePerMillion { get; init; }

    internal bool IsEnabled => !string.IsNullOrWhiteSpace(ApiKey);

    internal decimal EstimateCost(long inputTokens, long outputTokens) =>
        (inputTokens * InputPricePerMillion + outputTokens * OutputPricePerMillion) / 1_000_000;
}
