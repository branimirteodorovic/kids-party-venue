using AwesomeAssertions;
using FluentValidation.Results;
using KidsPartyVenue.Application.Providers.SearchProviders;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class SearchProvidersQueryValidatorTests
{
    private static readonly SearchProvidersQuery Valid = new("novi-sad", ProviderCategory.Venue);

    private readonly SearchProvidersQueryValidator _validator = new();

    public static TheoryData<SearchProvidersQuery> ValidQueries => new()
    {
        Valid,
        Valid with { Text = "" },
        Valid with { Text = "  " },
        Valid with { Text = new string('a', 300) },
        Valid with { Children = 1, Adults = 1 },
        Valid with { Children = 500, Adults = 500 },
        Valid with { Children = 20, PricePerChildFrom = 1, PricePerChildTo = 1, Budget = 1 },
        Valid with { Children = 20, PricePerChildFrom = 800 },
        Valid with { Children = 20, PricePerChildTo = 800 },
        Valid with { Children = 20, Sort = ProviderSort.Price },
        Valid with { Ages = [AgeGroup.UpTo3, AgeGroup.From11] },
        Valid with { Districts = Slugs(30), Amenities = Slugs(30) },
        Valid with { Page = 1, PageSize = 1 },
        Valid with { Page = int.MaxValue, PageSize = 50 }
    };

    public static TheoryData<SearchProvidersQuery, string> InvalidQueries => new()
    {
        { Valid with { City = "" }, nameof(SearchProvidersQuery.City) },
        { Valid with { Category = (ProviderCategory)99 }, nameof(SearchProvidersQuery.Category) },
        { Valid with { Text = new string('a', 301) }, nameof(SearchProvidersQuery.Text) },
        { Valid with { Text = "igra\0onica" }, nameof(SearchProvidersQuery.Text) },
        { Valid with { City = "novi\0sad" }, nameof(SearchProvidersQuery.City) },
        { Valid with { Districts = ["li\0man"] }, "Districts[0]" },
        { Valid with { Amenities = ["par\0king"] }, "Amenities[0]" },
        { Valid with { Children = 0 }, nameof(SearchProvidersQuery.Children) },
        { Valid with { Children = 501 }, nameof(SearchProvidersQuery.Children) },
        { Valid with { Adults = 0 }, nameof(SearchProvidersQuery.Adults) },
        { Valid with { Adults = 501 }, nameof(SearchProvidersQuery.Adults) },
        { Valid with { Ages = [(AgeGroup)99] }, "Ages[0]" },
        { Valid with { Districts = Slugs(31) }, nameof(SearchProvidersQuery.Districts) },
        { Valid with { Amenities = Slugs(31) }, nameof(SearchProvidersQuery.Amenities) },
        { Valid with { Children = 20, PricePerChildFrom = 0 }, nameof(SearchProvidersQuery.PricePerChildFrom) },
        { Valid with { Children = 20, PricePerChildTo = 0.5m }, nameof(SearchProvidersQuery.PricePerChildTo) },
        { Valid with { Children = 20, Budget = 100.5m }, nameof(SearchProvidersQuery.Budget) },
        { Valid with { Children = 20, PricePerChildFrom = 900, PricePerChildTo = 899 }, nameof(SearchProvidersQuery.PricePerChildTo) },
        { Valid with { PricePerChildFrom = 800 }, nameof(SearchProvidersQuery.Children) },
        { Valid with { PricePerChildTo = 800 }, nameof(SearchProvidersQuery.Children) },
        { Valid with { Budget = 20_000 }, nameof(SearchProvidersQuery.Children) },
        { Valid with { Sort = ProviderSort.Price }, nameof(SearchProvidersQuery.Children) },
        { Valid with { Sort = (ProviderSort)99 }, nameof(SearchProvidersQuery.Sort) },
        { Valid with { Page = 0 }, nameof(SearchProvidersQuery.Page) },
        { Valid with { PageSize = 0 }, nameof(SearchProvidersQuery.PageSize) },
        { Valid with { PageSize = 51 }, nameof(SearchProvidersQuery.PageSize) }
    };

    [Theory]
    [MemberData(nameof(ValidQueries))]
    public void Validate_ShouldPass_WhenEveryValueIsWithinItsLimits(SearchProvidersQuery query)
    {
        // Act
        ValidationResult result = _validator.Validate(query);

        // Assert
        result.Errors.Should().BeEmpty();
    }

    [Theory]
    [MemberData(nameof(InvalidQueries))]
    public void Validate_ShouldFail_WhenAValueIsPastItsLimit(SearchProvidersQuery query, string property)
    {
        // Act
        ValidationResult result = _validator.Validate(query);

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(property);
    }

    private static List<string> Slugs(int count) => [.. Enumerable.Range(1, count).Select(i => $"slug-{i}")];
}
