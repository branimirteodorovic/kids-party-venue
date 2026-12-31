using System.ComponentModel.DataAnnotations;

namespace KidsPartyVenue.API.Extensions;

/// <summary>How many photos one user can upload; two full profiles of 30 fit in the default window.</summary>
internal sealed class UploadRateLimitOptions
{
    public const string SectionName = "RateLimiting:Uploads";

    [Range(1, int.MaxValue)]
    public int PermitLimit { get; set; } = 60;

    [Range(1, int.MaxValue)]
    public int WindowSeconds { get; set; } = 600;
}
