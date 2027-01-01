using AwesomeAssertions;
using KidsPartyVenue.Application.Providers.ParseSearch;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class ParseSearchCacheTests
{
    private static readonly ParseSearchQuery Query = new("novi-sad", ProviderCategory.Venue, "15 dece, Šarengrad");

    [Theory]
    [InlineData("15 DECE, šarengrad")]
    [InlineData("  15  dece,\n\tŠarengrad ")]
    public void Key_ShouldBeTheSame_WhenOnlyCaseAndSpacesDiffer(string text)
    {
        // Assert
        ParseSearchCache.Key(Query with { Text = text }, "sr").Should().Be(ParseSearchCache.Key(Query, "sr"));
    }

    [Fact]
    public void Key_ShouldDiffer_WhenAnythingElseDiffers()
    {
        // Act
        string[] keys =
        [
            ParseSearchCache.Key(Query, "sr"),
            ParseSearchCache.Key(Query, "ru"),
            ParseSearchCache.Key(Query with { City = "subotica" }, "sr"),
            ParseSearchCache.Key(Query with { Category = ProviderCategory.Cakes }, "sr"),
            ParseSearchCache.Key(Query with { Text = "16 dece, Šarengrad" }, "sr"),
            ParseSearchCache.Key(Query with { Text = "15 dece, Sarengrad" }, "sr")
        ];

        // Assert
        keys.Should().OnlyHaveUniqueItems();
    }

    [Fact]
    public void Key_ShouldNotContainTheText()
    {
        // Assert
        ParseSearchCache.Key(Query, "sr").Should().MatchRegex("^search-text:sr:[0-9a-f]{64}$");
    }
}
