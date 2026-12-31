using System.ComponentModel.DataAnnotations;

namespace KidsPartyVenue.API.Extensions;

/// <summary>How many searches one address can log. Generous, because phones on a mobile network share addresses.</summary>
internal sealed class SearchLogRateLimitOptions
{
    public const string SectionName = "RateLimiting:SearchLog";

    [Range(1, int.MaxValue)]
    public int PermitLimit { get; set; } = 60;

    [Range(1, int.MaxValue)]
    public int WindowSeconds { get; set; } = 60;
}
