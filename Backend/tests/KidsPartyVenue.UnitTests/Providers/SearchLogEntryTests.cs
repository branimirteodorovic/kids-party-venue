using AwesomeAssertions;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class SearchLogEntryTests
{
    private static readonly DateTime UtcNow = new(2027, 1, 15, 12, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Create_ShouldKeepEachChosenValueOnce()
    {
        // Arrange
        Guid district = Guid.CreateVersion7();
        Guid amenity = Guid.CreateVersion7();
        var filters = new SearchLogFilters
        {
            DistrictIds = [district, district],
            AmenityIds = [amenity, amenity],
            Ages = [AgeGroup.From11, AgeGroup.UpTo3, AgeGroup.From11]
        };

        // Act
        Result<SearchLogEntry> result = Create(filters: filters);

        // Assert
        result.IsSuccess.Should().BeTrue();
        result.Value.DistrictIds.Should().Equal(district);
        result.Value.AmenityIds.Should().Equal(amenity);
        result.Value.Ages.Should().Equal(AgeGroup.UpTo3, AgeGroup.From11);
        result.Value.SearchedAtUtc.Should().Be(UtcNow);
    }

    [Fact]
    public void Create_ShouldFail_WhenTheSearchIdIsEmpty() =>
        Create(searchId: Guid.Empty).Error.Should().Be(SearchErrors.SearchIdRequired);

    [Fact]
    public void Create_ShouldFail_WhenTheLanguageIsUnknown() =>
        Create(language: (Language)99).Error.Should().Be(LocalizationErrors.UnsupportedLanguage);

    [Fact]
    public void Create_ShouldFail_WhenTheResultCountIsNegative() =>
        Create(resultCount: -1).Error.Should().Be(SearchErrors.NegativeResultCount);

    private static Result<SearchLogEntry> Create(
        Guid? searchId = null,
        SearchLogFilters? filters = null,
        Language language = Language.Sr,
        int resultCount = 0) =>
        SearchLogEntry.Create(
            searchId ?? Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            ProviderCategory.Venue,
            filters ?? new SearchLogFilters(),
            language,
            resultCount,
            UtcNow);
}
