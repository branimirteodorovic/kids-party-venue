using System.ComponentModel.DataAnnotations;

namespace KidsPartyVenue.API.Extensions;

/// <summary>How many texts one address can have parsed. Lower than the other limits, because each one can cost a model call.</summary>
internal sealed class ParseSearchRateLimitOptions
{
    public const string SectionName = "RateLimiting:ParseSearch";

    [Range(1, int.MaxValue)]
    public int PermitLimit { get; set; } = 20;

    [Range(1, int.MaxValue)]
    public int WindowSeconds { get; set; } = 60;
}
