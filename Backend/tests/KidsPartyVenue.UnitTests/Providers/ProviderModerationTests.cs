using AwesomeAssertions;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Geography;
using KidsPartyVenue.Domain.Phones;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class ProviderModerationTests
{
    private static readonly DateTime UtcNow = DateTime.UtcNow;
    private static readonly DateTime Later = UtcNow.AddHours(1);
    private static readonly DateTime MuchLater = UtcNow.AddHours(2);
    private static readonly PhoneNumber Phone = PhoneNumber.Create("064 123 4567").Value;
    private static readonly GeoCoordinate Location = GeoCoordinate.Create(45.2389, 19.8441).Value;

    [Fact]
    public void ChangeBasicInfo_ShouldFlagModeration_WhenMemberRenamesPublishedProfile()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Result result = Rename(provider, "Igraonica Zeka i Prijatelji", requiresModeration: true, Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Name.Should().Be("Igraonica Zeka i Prijatelji");
        provider.ModerationRequestedAtUtc.Should().Be(Later);
        provider.Status.Should().Be(ProviderStatus.Published);
    }

    [Fact]
    public void ChangeBasicInfo_ShouldFlagModeration_WhenOnlyTheCaseChanges()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Rename(provider, "IGRAONICA ZEKA", requiresModeration: true, Later);

        // Assert
        provider.ModerationRequestedAtUtc.Should().Be(Later);
    }

    [Fact]
    public void ChangeBasicInfo_ShouldNotFlag_WhenTrimmedNameIsUnchanged()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Result result = provider.ChangeBasicInfo(
            "  Igraonica Zeka ", "Novi opis", "Druga adresa 2", provider.CityId, null, cityHasDistricts: false, Location,
            Phone, requiresModeration: true, Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.ModerationRequestedAtUtc.Should().BeNull();
    }

    [Fact]
    public void ChangeBasicInfo_ShouldNotFlag_WhenModerationIsNotRequired()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Rename(provider, "Novo ime", requiresModeration: false, Later);

        // Assert
        provider.Name.Should().Be("Novo ime");
        provider.ModerationRequestedAtUtc.Should().BeNull();
    }

    [Fact]
    public void ChangeBasicInfo_ShouldNotFlag_WhenProfileIsDraft()
    {
        // Arrange
        Provider provider = CreateProvider();

        // Act
        Rename(provider, "Novo ime", requiresModeration: true, Later);

        // Assert
        provider.ModerationRequestedAtUtc.Should().BeNull();
    }

    [Fact]
    public void ChangeBasicInfo_ShouldNotFlag_WhenChangesWereRequested()
    {
        // Arrange
        Provider provider = Pending();
        provider.RequestChanges("Promenite ime", UtcNow).IsSuccess.Should().BeTrue();

        // Act
        Rename(provider, "Novo ime", requiresModeration: true, Later);

        // Assert
        provider.ModerationRequestedAtUtc.Should().BeNull();
    }

    [Fact]
    public void ChangeBasicInfo_ShouldKeepFirstTimestamp_WhenRenamedAgain()
    {
        // Arrange
        Provider provider = Published();
        Rename(provider, "Prvo novo ime", requiresModeration: true, Later);

        // Act
        Rename(provider, "Drugo novo ime", requiresModeration: true, MuchLater);

        // Assert
        provider.Name.Should().Be("Drugo novo ime");
        provider.ModerationRequestedAtUtc.Should().Be(Later);
    }

    [Fact]
    public void ChangeBasicInfo_ShouldKeepFlag_WhenRenamedBackToTheOldName()
    {
        // Arrange
        Provider provider = Published();
        Rename(provider, "Privremeno ime", requiresModeration: true, Later);

        // Act
        Rename(provider, "Igraonica Zeka", requiresModeration: true, MuchLater);

        // Assert
        provider.Name.Should().Be("Igraonica Zeka");
        provider.ModerationRequestedAtUtc.Should().Be(Later);
    }

    [Fact]
    public void ApproveChanges_ShouldClearFlag_AndKeepStatus()
    {
        // Arrange
        Provider provider = Published();
        Rename(provider, "Novo ime", requiresModeration: true, Later);

        // Act
        Result result = provider.ApproveChanges(MuchLater);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.ModerationRequestedAtUtc.Should().BeNull();
        provider.Status.Should().Be(ProviderStatus.Published);
        provider.UpdatedAtUtc.Should().Be(MuchLater);
    }

    [Fact]
    public void ApproveChanges_ShouldFail_WhenNothingIsFlagged()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Result result = provider.ApproveChanges(Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.NoChangesToApprove);
    }

    [Fact]
    public void SuspendAndUnsuspend_ShouldKeepFlag()
    {
        // Arrange
        Provider provider = Published();
        Rename(provider, "Novo ime", requiresModeration: true, Later);

        // Act
        provider.Suspend("Provera imena", MuchLater).IsSuccess.Should().BeTrue();
        DateTime? whileSuspended = provider.ModerationRequestedAtUtc;
        provider.Unsuspend(MuchLater).IsSuccess.Should().BeTrue();

        // Assert
        whileSuspended.Should().Be(Later);
        provider.ModerationRequestedAtUtc.Should().Be(Later);
    }

    [Fact]
    public void ApproveChanges_ShouldWork_WhenProfileIsSuspended()
    {
        // Arrange
        Provider provider = Published();
        Rename(provider, "Novo ime", requiresModeration: true, Later);
        provider.Suspend("Provera imena", Later).IsSuccess.Should().BeTrue();

        // Act
        Result result = provider.ApproveChanges(MuchLater);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.ModerationRequestedAtUtc.Should().BeNull();
        provider.SuspendedAtUtc.Should().NotBeNull();
    }

    private static Result Rename(Provider provider, string name, bool requiresModeration, DateTime utcNow) =>
        provider.ChangeBasicInfo(
            name, null, "Bulevar oslobođenja 1", provider.CityId, null, cityHasDistricts: false, Location, Phone,
            requiresModeration, utcNow);

    private static Provider Published()
    {
        Provider provider = Pending();
        provider.Approve(UtcNow).IsSuccess.Should().BeTrue();

        return provider;
    }

    private static Provider Pending()
    {
        Provider provider = CreateProvider();
        provider.ChangeBookingPolicy(BookingPolicy.Create(DepositType.None, null, null, 7).Value, UtcNow);
        provider.ChangeVenueDetails(
            VenueDetails.Create(
                30, null, 3, 10, OutsideFoodRule.NotAllowed, OutsideFoodRule.Allowed, FoodService.ForPurchase,
                hasOwnAnimator: true, hasOwnPhotographer: false, hasSmokingArea: false).Value,
            UtcNow);
        provider.SubmitForReview(UtcNow).IsSuccess.Should().BeTrue();

        return provider;
    }

    private static Provider CreateProvider() =>
        Provider.Create(
            "igraonica-zeka", "Igraonica Zeka", ProviderCategory.Venue, null, "Bulevar oslobođenja 1", Guid.CreateVersion7(),
            null, cityHasDistricts: false, Location, Phone, isClaimed: true, UtcNow).Value;
}
