namespace KidsPartyVenue.Domain.Providers;

/// <summary>What a parent asked for in a logged search. A list is empty and a number null when it wasn't chosen.</summary>
public sealed record SearchLogFilters
{
    public IReadOnlyList<Guid> DistrictIds { get; init; } = [];
    public IReadOnlyList<Guid> AmenityIds { get; init; } = [];
    public IReadOnlyList<AgeGroup> Ages { get; init; } = [];
    public int? Children { get; init; }
    public int? Adults { get; init; }
    public bool OwnCake { get; init; }
    public bool OwnFood { get; init; }
    public decimal? PricePerChildFrom { get; init; }
    public decimal? PricePerChildTo { get; init; }
    public decimal? Budget { get; init; }

    /// <summary>Whether the search had text. The text itself is never kept, because it can hold a name or a phone number.</summary>
    public bool HasText { get; init; }
}
