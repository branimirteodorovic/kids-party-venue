using AwesomeAssertions;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Engagement;

namespace KidsPartyVenue.UnitTests.Engagement;

public sealed class EngagementEventTests
{
    private static readonly DateTime UtcNow = new(2027, 1, 15, 12, 0, 0, DateTimeKind.Utc);

    [Theory]
    [InlineData(EngagementEventType.SearchImpression, 1)]
    [InlineData(EngagementEventType.SearchImpression, EngagementEvent.MaxPosition)]
    [InlineData(EngagementEventType.ProfileView, null)]
    public void Create_ShouldKeepEveryValue(EngagementEventType type, int? position)
    {
        // Arrange
        Guid providerId = Guid.CreateVersion7();

        // Act
        Result<EngagementEvent> result = EngagementEvent.Create(providerId, type, position, UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
        result.Value.Should().BeEquivalentTo(new { ProviderId = providerId, Type = type, Position = position, OccurredAtUtc = UtcNow });
    }

    [Theory]
    [InlineData(EngagementEventType.SearchImpression, null)]
    [InlineData(EngagementEventType.SearchImpression, 0)]
    [InlineData(EngagementEventType.SearchImpression, EngagementEvent.MaxPosition + 1)]
    [InlineData(EngagementEventType.ProfileView, 1)]
    public void Create_ShouldFail_WhenThePositionDoesNotFitTheType(EngagementEventType type, int? position) =>
        EngagementEvent.Create(Guid.CreateVersion7(), type, position, UtcNow).Error.Should().Be(EngagementErrors.InvalidPosition);

    [Fact]
    public void Create_ShouldFail_WhenTheTypeIsUnknown() =>
        EngagementEvent.Create(Guid.CreateVersion7(), (EngagementEventType)99, null, UtcNow).Error.Should().Be(EngagementErrors.UnknownType);
}
