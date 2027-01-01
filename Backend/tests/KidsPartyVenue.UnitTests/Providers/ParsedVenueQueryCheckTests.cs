using AwesomeAssertions;
using KidsPartyVenue.Application.Abstractions.Search;
using KidsPartyVenue.Application.Providers.ParseSearch;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class ParsedVenueQueryCheckTests
{
    private const string Text = "Rođendan za 15 dece,  subota popodne, Liman";

    private static readonly VenueQueryOption[] Districts = [new("liman", "Liman"), new("telep", "Telep")];
    private static readonly VenueQueryOption[] Amenities = [new("parking", "Parking"), new("trampolina", "Trampolina")];

    [Fact]
    public void Check_ShouldKeepEveryValidFilter()
    {
        // Act
        ParseSearchResponse response = Check(new ParsedVenueQuery
        {
            Children = 15,
            Adults = 500,
            Ages = [AgeGroup.From7To10, AgeGroup.From4To6, AgeGroup.From7To10],
            Districts = ["telep", "liman", "telep"],
            Amenities = ["parking"],
            OwnCake = true,
            OwnFood = true,
            PricePerChildFrom = 800,
            PricePerChildTo = 1_500,
            Budget = 20_000
        });

        // Assert
        response.Should().BeEquivalentTo(new ParseSearchResponse
        {
            Filters = new SearchFiltersResponse
            {
                Children = 15,
                Adults = 500,
                Ages = [AgeGroup.From4To6, AgeGroup.From7To10],
                Districts = ["liman", "telep"],
                Amenities = ["parking"],
                OwnCake = true,
                OwnFood = true,
                PricePerChildFrom = 800,
                PricePerChildTo = 1_500,
                Budget = 20_000
            }
        });
    }

    [Fact]
    public void Check_ShouldDropOnlyUnknownSlugs()
    {
        // Act
        SearchFiltersResponse filters = Check(new ParsedVenueQuery
        {
            Districts = ["liman", "Telep", "parking", "dorcol", "li\0man", ""],
            Amenities = ["bazen", "trampolina"]
        }).Filters;

        // Assert
        filters.Districts.Should().Equal("liman");
        filters.Amenities.Should().Equal("trampolina");
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-5)]
    [InlineData(501)]
    public void Check_ShouldDropGuestCount_WhenSearchRejectsIt(int count)
    {
        // Act
        SearchFiltersResponse filters = Check(new ParsedVenueQuery { Children = count, Adults = count, OwnCake = true }).Filters;

        // Assert
        filters.Should().BeEquivalentTo(new SearchFiltersResponse { OwnCake = true });
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(99.5)]
    public void Check_ShouldDropPrice_WhenSearchRejectsIt(double amount)
    {
        // Act
        SearchFiltersResponse filters = Check(new ParsedVenueQuery
        {
            Children = 15,
            PricePerChildFrom = (decimal)amount,
            PricePerChildTo = (decimal)amount,
            Budget = (decimal)amount
        }).Filters;

        // Assert
        filters.Should().BeEquivalentTo(new SearchFiltersResponse { Children = 15 });
    }

    [Fact]
    public void Check_ShouldDropTheHighestPrice_WhenItIsBelowTheLowest()
    {
        // Act
        SearchFiltersResponse filters =
            Check(new ParsedVenueQuery { Children = 15, PricePerChildFrom = 900, PricePerChildTo = 800 }).Filters;

        // Assert
        filters.PricePerChildFrom.Should().Be(900);
        filters.PricePerChildTo.Should().BeNull();
    }

    [Fact]
    public void Check_ShouldKeepPrices_WhenThereAreNoChildren()
    {
        // Act
        SearchFiltersResponse filters =
            Check(new ParsedVenueQuery { PricePerChildFrom = 800, PricePerChildTo = 900, Budget = 20_000 }).Filters;

        // Assert
        filters.Should().BeEquivalentTo(
            new SearchFiltersResponse { PricePerChildFrom = 800, PricePerChildTo = 900, Budget = 20_000 });
    }

    [Fact]
    public void Check_ShouldDropUnknownAgeGroups()
    {
        // Act
        SearchFiltersResponse filters = Check(new ParsedVenueQuery { Ages = [(AgeGroup)99, AgeGroup.UpTo3] }).Filters;

        // Assert
        filters.Ages.Should().Equal(AgeGroup.UpTo3);
    }

    [Fact]
    public void Check_ShouldReturnOnlyPartsThatAreInTheText()
    {
        // Act
        List<string> notUnderstood = Check(new ParsedVenueQuery
        {
            NotUnderstood = ["DECE, subota", " popodne ", "POPODNE", "Saturday", "nedelja", "", " ", null!]
        }).NotUnderstood;

        // Assert
        notUnderstood.Should().Equal("dece, subota", "popodne");
    }

    private static ParseSearchResponse Check(ParsedVenueQuery parsed) => ParsedVenueQueryCheck.Check(
        parsed,
        new ParseSearchQuery("novi-sad", ProviderCategory.Venue, Text),
        new VenueQueryText(Text, Language.Sr, Districts, Amenities));
}
