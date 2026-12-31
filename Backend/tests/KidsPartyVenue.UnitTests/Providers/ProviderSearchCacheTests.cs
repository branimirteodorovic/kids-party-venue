using AwesomeAssertions;
using KidsPartyVenue.Application.Providers.SearchProviders;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class ProviderSearchCacheTests
{
    private static readonly SearchProvidersQuery Search = new("novi-sad", ProviderCategory.Venue)
    {
        Text = "bazen",
        Children = 20,
        PricePerChildFrom = 700,
        PricePerChildTo = 900,
        Budget = 20_000,
        Ages = [AgeGroup.UpTo3, AgeGroup.From4To6],
        Districts = ["liman", "telep"],
        Amenities = ["parking", "trampolina"]
    };

    public static TheoryData<SearchProvidersQuery> DifferentSearches => new()
    {
        Search with { City = "subotica" },
        Search with { Category = ProviderCategory.Cakes },
        Search with { Text = "park" },
        Search with { Text = null },
        Search with { Children = 21 },
        Search with { Children = null },
        Search with { Adults = 20 },
        Search with { Ages = [AgeGroup.UpTo3] },
        Search with { Districts = ["liman"] },
        Search with { Districts = ["liman-telep"] },
        Search with { Amenities = ["parking"] },
        Search with { Districts = ["parking", "trampolina"], Amenities = ["liman", "telep"] },
        Search with { OwnCake = true },
        Search with { OwnFood = true },
        Search with { PricePerChildFrom = 800 },
        Search with { PricePerChildTo = 800 },
        Search with { Budget = 800 },
        Search with { Sort = ProviderSort.Price },
        Search with { Page = 2 },
        Search with { PageSize = 21 }
    };

    public static TheoryData<SearchProvidersQuery> EqualSearches => new()
    {
        Search with { Text = "  bazen " },
        Search with { Ages = [AgeGroup.From4To6, AgeGroup.UpTo3, AgeGroup.From4To6] },
        Search with { Districts = ["telep", "liman", "telep"] },
        Search with { Amenities = ["trampolina", "parking", "parking"] },
        Search with { PricePerChildFrom = 700.0m, PricePerChildTo = 900.00m, Budget = 20_000.0m },
        Search with { OwnCake = false, Sort = ProviderSort.Recommended, Page = 1, PageSize = 20 }
    };

    [Theory]
    [MemberData(nameof(DifferentSearches))]
    public void Key_ShouldDiffer_WhenAParameterDiffers(SearchProvidersQuery other)
    {
        // Act & Assert
        ProviderSearchCache.Key(other, "sr").Should().NotBe(ProviderSearchCache.Key(Search, "sr"));
    }

    [Theory]
    [MemberData(nameof(EqualSearches))]
    public void Key_ShouldBeTheSame_WhenTheSearchMeansTheSame(SearchProvidersQuery other)
    {
        // Act & Assert
        ProviderSearchCache.Key(other, "sr").Should().Be(ProviderSearchCache.Key(Search, "sr"));
    }

    [Theory]
    [InlineData("")]
    [InlineData("  ")]
    public void Key_ShouldBeTheSame_WhenTheTextIsBlankOrMissing(string text)
    {
        // Act & Assert
        ProviderSearchCache.Key(Search with { Text = text }, "sr")
            .Should().Be(ProviderSearchCache.Key(Search with { Text = null }, "sr"));
    }

    [Fact]
    public void Key_ShouldDiffer_WhenTheLanguageDiffers()
    {
        // Arrange
        string[] languages = ["sr", "en", "ru"];

        // Act & Assert
        languages.Select(l => ProviderSearchCache.Key(Search, l)).Should().OnlyHaveUniqueItems();
    }

    [Fact]
    public void Key_ShouldKeepItsLength_WhenTheSearchIsTheLongest()
    {
        // Arrange
        string[] slugs = [.. Enumerable.Range(10, 30).Select(i => $"{new string('a', 98)}{i}")];
        SearchProvidersQuery longest = Search with { Text = new string('ш', 300), Districts = slugs, Amenities = slugs };

        // Act
        string key = ProviderSearchCache.Key(longest, "sr");

        // Assert
        key.Should().HaveLength(ProviderSearchCache.Key(Search, "sr").Length).And.MatchRegex("^provider-search:sr:[0-9a-f]{64}$");
    }
}
