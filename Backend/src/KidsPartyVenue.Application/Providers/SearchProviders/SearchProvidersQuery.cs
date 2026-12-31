using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Paging;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.SearchProviders;

/// <summary>
/// Publicly visible providers of one category in one city that fit the party. The city, districts and amenities are slugs.
/// The price filters and sorting by price need the number of children.
/// </summary>
public sealed record SearchProvidersQuery(string City, ProviderCategory Category) : IQuery<PagedResponse<ProviderSearchResponse>>
{
    public const int DefaultPageSize = 20;
    public const int MaxPageSize = 50;
    public const int MaxListLength = 30;
    public const int MaxTextLength = 300;

    /// <summary>Words from the name, area label or description, all of them needed; blank is the same as none.</summary>
    public string? Text { get; init; }

    public int? Children { get; init; }
    public int? Adults { get; init; }

    /// <summary>A venue fits when its ages overlap at least one of them.</summary>
    public IReadOnlyList<AgeGroup> Ages { get; init; } = [];

    public IReadOnlyList<string> Districts { get; init; } = [];

    /// <summary>A venue must have all of them.</summary>
    public IReadOnlyList<string> Amenities { get; init; } = [];

    public bool OwnCake { get; init; }
    public bool OwnFood { get; init; }
    public decimal? PricePerChildFrom { get; init; }
    public decimal? PricePerChildTo { get; init; }

    /// <summary>The most the whole party may cost.</summary>
    public decimal? Budget { get; init; }

    public ProviderSort Sort { get; init; } = ProviderSort.Recommended;
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = DefaultPageSize;

    /// <summary>With one of them, venues without a fitting offering are left out.</summary>
    internal bool HasPriceFilter => PricePerChildFrom is not null || PricePerChildTo is not null || Budget is not null;
}
