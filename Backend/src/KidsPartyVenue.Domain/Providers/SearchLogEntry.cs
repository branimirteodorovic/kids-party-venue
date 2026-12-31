using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Domain.Providers;

/// <summary>
/// One anonymous search, as the parent last refined it. It holds nothing that says who searched.
/// </summary>
public sealed class SearchLogEntry : Entity
{
    /// <summary>The highest price or budget an entry can hold.</summary>
    public const decimal MaxAmount = 9_999_999_999m;

    private SearchLogEntry()
    {
    }

    public Guid Id { get; private set; }

    /// <summary>Random, made by the browser. Later calls with it refine the same search.</summary>
    public Guid SearchId { get; private set; }

    /// <summary>When the search was first logged.</summary>
    public DateTime SearchedAtUtc { get; private set; }

    public Guid CityId { get; private set; }

    public ProviderCategory Category { get; private set; }

    public IReadOnlyList<Guid> DistrictIds { get; private set; } = [];

    public IReadOnlyList<Guid> AmenityIds { get; private set; } = [];

    public IReadOnlyList<AgeGroup> Ages { get; private set; } = [];

    public int? Children { get; private set; }

    public int? Adults { get; private set; }

    public bool OwnCake { get; private set; }

    public bool OwnFood { get; private set; }

    public decimal? PricePerChildFrom { get; private set; }

    public decimal? PricePerChildTo { get; private set; }

    public decimal? Budget { get; private set; }

    public bool HasText { get; private set; }

    /// <summary>The language of the site while searching.</summary>
    public Language Language { get; private set; }

    /// <summary>How many venues the parent was shown in total; 0 marks a search that found nothing.</summary>
    public int ResultCount { get; private set; }

    public static Result<SearchLogEntry> Create(
        Guid searchId,
        Guid cityId,
        ProviderCategory category,
        SearchLogFilters filters,
        Language language,
        int resultCount,
        DateTime utcNow)
    {
        if (searchId == Guid.Empty)
        {
            return Result.Failure<SearchLogEntry>(SearchErrors.SearchIdRequired);
        }

        if (!Enum.IsDefined(language))
        {
            return Result.Failure<SearchLogEntry>(LocalizationErrors.UnsupportedLanguage);
        }

        if (resultCount < 0)
        {
            return Result.Failure<SearchLogEntry>(SearchErrors.NegativeResultCount);
        }

        return new SearchLogEntry
        {
            Id = Guid.CreateVersion7(),
            SearchId = searchId,
            SearchedAtUtc = utcNow,
            CityId = cityId,
            Category = category,
            DistrictIds = [.. filters.DistrictIds.Distinct()],
            AmenityIds = [.. filters.AmenityIds.Distinct()],
            Ages = [.. filters.Ages.Distinct().Order()],
            Children = filters.Children,
            Adults = filters.Adults,
            OwnCake = filters.OwnCake,
            OwnFood = filters.OwnFood,
            PricePerChildFrom = filters.PricePerChildFrom,
            PricePerChildTo = filters.PricePerChildTo,
            Budget = filters.Budget,
            HasText = filters.HasText,
            Language = language,
            ResultCount = resultCount
        };
    }
}
