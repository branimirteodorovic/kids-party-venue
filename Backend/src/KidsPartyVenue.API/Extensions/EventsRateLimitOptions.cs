using System.ComponentModel.DataAnnotations;

namespace KidsPartyVenue.API.Extensions;

/// <summary>How many batches of events one address can send. Generous, because phones on a mobile network share addresses.</summary>
internal sealed class EventsRateLimitOptions
{
    public const string SectionName = "RateLimiting:Events";

    [Range(1, int.MaxValue)]
    public int PermitLimit { get; set; } = 60;

    [Range(1, int.MaxValue)]
    public int WindowSeconds { get; set; } = 60;
}
