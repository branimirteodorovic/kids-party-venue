using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.ParseSearch;

/// <summary>
/// Filters under the names the search has for them. What the text doesn't mention is null, empty or false. There can be a
/// price without a number of children, which the search needs then.
/// </summary>
public sealed record SearchFiltersResponse
{
    public int? Children { get; init; }
    public int? Adults { get; init; }
    public List<AgeGroup> Ages { get; init; } = [];

    /// <summary>Slugs of the city's districts.</summary>
    public List<string> Districts { get; init; } = [];

    /// <summary>Slugs.</summary>
    public List<string> Amenities { get; init; } = [];

    public bool OwnCake { get; init; }
    public bool OwnFood { get; init; }
    public decimal? PricePerChildFrom { get; init; }
    public decimal? PricePerChildTo { get; init; }

    /// <summary>The most the whole party may cost.</summary>
    public decimal? Budget { get; init; }
}
