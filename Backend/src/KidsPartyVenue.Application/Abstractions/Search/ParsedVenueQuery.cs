using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Abstractions.Search;

/// <summary>A parser's unchecked answer. What the text doesn't mention is null, empty or false.</summary>
public sealed record ParsedVenueQuery
{
    public int? Children { get; init; }
    public int? Adults { get; init; }
    public IReadOnlyList<AgeGroup> Ages { get; init; } = [];

    /// <summary>Slugs, which may not exist.</summary>
    public IReadOnlyList<string> Districts { get; init; } = [];

    /// <summary>Slugs, which may not exist.</summary>
    public IReadOnlyList<string> Amenities { get; init; } = [];

    public bool OwnCake { get; init; }
    public bool OwnFood { get; init; }
    public decimal? PricePerChildFrom { get; init; }
    public decimal? PricePerChildTo { get; init; }
    public decimal? Budget { get; init; }

    /// <summary>The parts of the text that no filter covers.</summary>
    public IReadOnlyList<string> NotUnderstood { get; init; } = [];

    // It can hold the parent's own words
    public override string ToString() => nameof(ParsedVenueQuery);
}
