namespace KidsPartyVenue.Application.Providers.SearchProviders;

/// <summary>A search result with what its card shows.</summary>
public sealed record ProviderSearchResponse
{
    public Guid Id { get; init; }
    public string Slug { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string? AreaLabel { get; init; }
    public PublicDistrictResponse? District { get; init; }

    /// <summary>Outside the chosen districts but close to one of them.</summary>
    public bool IsNearby { get; init; }

    public double Latitude { get; init; }
    public double Longitude { get; init; }

    /// <summary>The first approved photo.</summary>
    public MediaResponse? Cover { get; init; }

    public int? MaxChildren { get; init; }

    /// <summary>Null when the venue sets no limit.</summary>
    public int? MaxAdults { get; init; }

    public int? MinAge { get; init; }
    public int? MaxAge { get; init; }

    /// <summary>Only the amenities offered as search filters, in catalog order.</summary>
    public List<PublicAmenityResponse> Amenities { get; init; } = [];

    /// <summary>The offering the estimate is for, or the cheapest one without a number of children. Null without offerings.</summary>
    public PriceFromResponse? PriceFrom { get; init; }

    /// <summary>Null when the search has no number of children.</summary>
    public PriceEstimateResponse? Estimate { get; init; }
}
