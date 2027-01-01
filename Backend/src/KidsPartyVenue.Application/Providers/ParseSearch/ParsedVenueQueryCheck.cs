using FluentValidation.Results;
using KidsPartyVenue.Application.Abstractions.Search;
using KidsPartyVenue.Application.Providers.SearchProviders;

namespace KidsPartyVenue.Application.Providers.ParseSearch;

/// <summary>Keeps what the search would accept of a parser's answer, and drops the rest.</summary>
internal static class ParsedVenueQueryCheck
{
    private static readonly SearchProvidersQueryValidator Validator = new();

    public static ParseSearchResponse Check(ParsedVenueQuery parsed, ParseSearchQuery query, VenueQueryText options)
    {
        var search = new SearchProvidersQuery(query.City, query.Category)
        {
            Children = parsed.Children,
            Adults = parsed.Adults,
            Ages = [.. parsed.Ages.Where(Enum.IsDefined).Distinct().Order()],
            Districts = Known(parsed.Districts, options.Districts),
            Amenities = Known(parsed.Amenities, options.Amenities),
            OwnCake = parsed.OwnCake,
            OwnFood = parsed.OwnFood,
            PricePerChildFrom = parsed.PricePerChildFrom,
            PricePerChildTo = parsed.PricePerChildTo,
            Budget = parsed.Budget
        };

        // Prices without children are an error on Children, which is null then, so the prices stay
        HashSet<string> rejected = [.. Validator.Validate(search).Errors.Select(PropertyName)];

        return new ParseSearchResponse
        {
            Filters = new SearchFiltersResponse
            {
                Children = Accepted(nameof(search.Children)) ? search.Children : null,
                Adults = Accepted(nameof(search.Adults)) ? search.Adults : null,
                Ages = [.. search.Ages],
                Districts = Accepted(nameof(search.Districts)) ? [.. search.Districts] : [],
                Amenities = Accepted(nameof(search.Amenities)) ? [.. search.Amenities] : [],
                OwnCake = search.OwnCake,
                OwnFood = search.OwnFood,
                PricePerChildFrom = Accepted(nameof(search.PricePerChildFrom)) ? search.PricePerChildFrom : null,
                PricePerChildTo = Accepted(nameof(search.PricePerChildTo)) ? search.PricePerChildTo : null,
                Budget = Accepted(nameof(search.Budget)) ? search.Budget : null
            },
            NotUnderstood = FoundInText(parsed.NotUnderstood, query.Text)
        };

        bool Accepted(string property) => !rejected.Contains(property);
    }

    // An error in a list names the item too, such as "Districts[0]"
    private static string PropertyName(ValidationFailure failure) => failure.PropertyName.Split('[')[0];

    private static string[] Known(IReadOnlyList<string> slugs, IReadOnlyList<VenueQueryOption> options) =>
        [.. options.Select(o => o.Slug).Where(slugs.Contains)];

    // The page shows these as the parent's words, so nothing the model made up may be among them
    private static List<string> FoundInText(IReadOnlyList<string> parts, string text)
    {
        string searched = ParseSearchCache.CollapseSpaces(text);

        return
        [
            .. parts
                .Where(part => !string.IsNullOrWhiteSpace(part))
                .Select(ParseSearchCache.CollapseSpaces)
                .Select(part => (Start: searched.IndexOf(part, StringComparison.OrdinalIgnoreCase), part.Length))
                .Where(part => part.Start >= 0)
                .Select(part => searched.Substring(part.Start, part.Length))
                .Distinct(StringComparer.OrdinalIgnoreCase)
        ];
    }
}
