namespace KidsPartyVenue.Application.Providers.ParseSearch;

public sealed record ParseSearchResponse
{
    public SearchFiltersResponse Filters { get; init; } = new();

    /// <summary>The parts of the text that no filter covers, as the parent wrote them.</summary>
    public List<string> NotUnderstood { get; init; } = [];
}
