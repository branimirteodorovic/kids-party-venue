using AwesomeAssertions;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Geography;
using KidsPartyVenue.Domain.Phones;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class ProviderChangeReviewTests
{
    private const string LiveName = "Igraonica Zeka";
    private const string LiveDescription = "Igraonica za decu do 10 godina.";

    private static readonly DateTime UtcNow = DateTime.UtcNow;
    private static readonly DateTime Later = UtcNow.AddHours(1);
    private static readonly DateTime MuchLater = UtcNow.AddHours(2);
    private static readonly PhoneNumber Phone = PhoneNumber.Create("064 123 4567").Value;
    private static readonly GeoCoordinate Location = GeoCoordinate.Create(45.2389, 19.8441).Value;

    [Fact]
    public void ChangeBasicInfo_ShouldHoldNameAndDescription_WhenMemberEditsPublishedProfile()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Result result = provider.ChangeBasicInfo(
            "Igraonica Zeka i Prijatelji", "Novi opis", "Druga adresa 2", provider.CityId, null, cityHasDistricts: false,
            Location, Phone, requiresReview: true, Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Name.Should().Be(LiveName);
        provider.Description.Should().Be(LiveDescription);
        provider.Address.Should().Be("Druga adresa 2");
        provider.PendingName.Should().Be("Igraonica Zeka i Prijatelji");
        provider.PendingDescriptionSet.Should().BeTrue();
        provider.PendingDescription.Should().Be("Novi opis");
        provider.ChangesSubmittedAtUtc.Should().Be(Later);
        provider.HasPendingChanges.Should().BeTrue();
        provider.Status.Should().Be(ProviderStatus.Published);
    }

    [Fact]
    public void ChangeBasicInfo_ShouldHoldOnlyTheChangedField_WhenNameIsUnchanged()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Edit(provider, "  Igraonica Zeka ", "Novi opis", requiresReview: true, Later);

        // Assert
        provider.PendingName.Should().BeNull();
        provider.PendingDescription.Should().Be("Novi opis");
    }

    [Fact]
    public void ChangeBasicInfo_ShouldHoldRename_WhenOnlyTheCaseChanges()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Edit(provider, "IGRAONICA ZEKA", LiveDescription, requiresReview: true, Later);

        // Assert
        provider.Name.Should().Be(LiveName);
        provider.PendingName.Should().Be("IGRAONICA ZEKA");
        provider.PendingDescriptionSet.Should().BeFalse();
    }

    [Fact]
    public void ChangeBasicInfo_ShouldGoLive_WhenReviewIsNotRequired()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Edit(provider, "Novo ime", "Novi opis", requiresReview: false, Later);

        // Assert
        provider.Name.Should().Be("Novo ime");
        provider.Description.Should().Be("Novi opis");
        provider.HasPendingChanges.Should().BeFalse();
        provider.ChangesSubmittedAtUtc.Should().BeNull();
    }

    [Fact]
    public void ChangeBasicInfo_ShouldGoLive_WhenProfileIsDraft()
    {
        // Arrange
        Provider provider = CreateProvider();

        // Act
        Edit(provider, "Novo ime", "Novi opis", requiresReview: true, Later);

        // Assert
        provider.Name.Should().Be("Novo ime");
        provider.HasPendingChanges.Should().BeFalse();
    }

    [Fact]
    public void ChangeBasicInfo_ShouldGoLive_WhenChangesWereRequested()
    {
        // Arrange
        Provider provider = Pending();
        provider.RequestChanges("Promenite ime", UtcNow).IsSuccess.Should().BeTrue();

        // Act
        Edit(provider, "Novo ime", LiveDescription, requiresReview: true, Later);

        // Assert
        provider.Name.Should().Be("Novo ime");
        provider.HasPendingChanges.Should().BeFalse();
    }

    [Fact]
    public void ChangeBasicInfo_ShouldLeavePendingChanges_WhenAdminEdits()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, "Ime vlasnika", LiveDescription, requiresReview: true, Later);

        // Act
        Edit(provider, "Ime admina", LiveDescription, requiresReview: false, MuchLater);

        // Assert
        provider.Name.Should().Be("Ime admina");
        provider.PendingName.Should().Be("Ime vlasnika");
        provider.ChangesSubmittedAtUtc.Should().Be(Later);
    }

    [Fact]
    public void ChangeBasicInfo_ShouldClearTheField_WhenMemberSendsTheLiveValueBack()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, "Novo ime", "Novi opis", requiresReview: true, Later);

        // Act
        Edit(provider, LiveName, "Novi opis", requiresReview: true, MuchLater);

        // Assert
        provider.PendingName.Should().BeNull();
        provider.PendingDescription.Should().Be("Novi opis");
        provider.ChangesSubmittedAtUtc.Should().Be(MuchLater);
    }

    [Fact]
    public void ChangeBasicInfo_ShouldClearTheSet_WhenNoFieldIsLeft()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, "Novo ime", LiveDescription, requiresReview: true, Later);
        provider.ReturnChanges("Ime nije dozvoljeno", Later).IsSuccess.Should().BeTrue();

        // Act
        Edit(provider, LiveName, LiveDescription, requiresReview: true, MuchLater);

        // Assert
        provider.HasPendingChanges.Should().BeFalse();
        provider.ChangesSubmittedAtUtc.Should().BeNull();
        provider.ChangesReturnedAtUtc.Should().BeNull();
        provider.ChangesReturnComment.Should().BeNull();
    }

    [Fact]
    public void ChangeBasicInfo_ShouldMoveTimestamp_WhenPendingSetChanges()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, "Prvo novo ime", LiveDescription, requiresReview: true, Later);

        // Act
        Edit(provider, "Drugo novo ime", LiveDescription, requiresReview: true, MuchLater);

        // Assert
        provider.Name.Should().Be(LiveName);
        provider.PendingName.Should().Be("Drugo novo ime");
        provider.ChangesSubmittedAtUtc.Should().Be(MuchLater);
    }

    [Fact]
    public void ChangeBasicInfo_ShouldKeepTimestampAndReturn_WhenPendingSetIsTheSame()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, "Novo ime", LiveDescription, requiresReview: true, UtcNow);
        provider.ReturnChanges("Ime nije dozvoljeno", Later).IsSuccess.Should().BeTrue();

        // Act
        Edit(provider, "Novo ime", LiveDescription, requiresReview: true, MuchLater);

        // Assert
        provider.ChangesSubmittedAtUtc.Should().Be(UtcNow);
        provider.ChangesReturnedAtUtc.Should().Be(Later);
        provider.ChangesReturnComment.Should().Be("Ime nije dozvoljeno");
    }

    [Fact]
    public void ChangeBasicInfo_ShouldResubmit_WhenReturnedSetChanges()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, "Novo ime", LiveDescription, requiresReview: true, UtcNow);
        provider.ReturnChanges("Ime nije dozvoljeno", Later).IsSuccess.Should().BeTrue();

        // Act
        Edit(provider, "Ispravljeno ime", LiveDescription, requiresReview: true, MuchLater);

        // Assert
        provider.PendingName.Should().Be("Ispravljeno ime");
        provider.ChangesSubmittedAtUtc.Should().Be(MuchLater);
        provider.ChangesReturnedAtUtc.Should().BeNull();
        provider.ChangesReturnComment.Should().BeNull();
    }

    [Fact]
    public void ApproveChanges_ShouldPutPendingValuesLive_AndKeepStatus()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, "Novo ime", "Novi opis", requiresReview: true, Later);

        // Act
        Result result = provider.ApproveChanges(MuchLater);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Name.Should().Be("Novo ime");
        provider.Description.Should().Be("Novi opis");
        provider.HasPendingChanges.Should().BeFalse();
        provider.PendingDescription.Should().BeNull();
        provider.ChangesSubmittedAtUtc.Should().BeNull();
        provider.Status.Should().Be(ProviderStatus.Published);
        provider.UpdatedAtUtc.Should().Be(MuchLater);
    }

    [Fact]
    public void ApproveChanges_ShouldKeepTheLiveName_WhenOnlyDescriptionIsPending()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, LiveName, "Novi opis", requiresReview: true, Later);

        // Act
        provider.ApproveChanges(MuchLater).IsSuccess.Should().BeTrue();

        // Assert
        provider.Name.Should().Be(LiveName);
        provider.Description.Should().Be("Novi opis");
    }

    [Fact]
    public void ApproveChanges_ShouldRemoveDescription_WhenRemovalIsPending()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, LiveName, "   ", requiresReview: true, Later);

        // Act
        provider.ApproveChanges(MuchLater).IsSuccess.Should().BeTrue();

        // Assert
        provider.Description.Should().BeNull();
        provider.PendingDescriptionSet.Should().BeFalse();
    }

    [Fact]
    public void ChangeBasicInfo_ShouldHoldRemoval_WhenMemberClearsDescription()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Edit(provider, LiveName, null, requiresReview: true, Later);

        // Assert
        provider.Description.Should().Be(LiveDescription);
        provider.PendingDescriptionSet.Should().BeTrue();
        provider.PendingDescription.Should().BeNull();
        provider.HasPendingChanges.Should().BeTrue();
    }

    [Fact]
    public void ApproveChanges_ShouldFail_WhenNothingIsPending()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Result result = provider.ApproveChanges(Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.NoChangesToApprove);
    }

    [Fact]
    public void ApproveChanges_ShouldFail_WhenChangesWereReturned()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, "Novo ime", LiveDescription, requiresReview: true, Later);
        provider.ReturnChanges("Ime nije dozvoljeno", Later).IsSuccess.Should().BeTrue();

        // Act
        Result result = provider.ApproveChanges(MuchLater);

        // Assert
        result.Error.Should().Be(ProviderErrors.NoChangesToApprove);
        provider.Name.Should().Be(LiveName);
    }

    [Fact]
    public void ApproveChanges_ShouldWork_WhenProfileIsHidden()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, "Novo ime", LiveDescription, requiresReview: true, Later);
        provider.Hide("Provera imena", Later).IsSuccess.Should().BeTrue();

        // Act
        Result result = provider.ApproveChanges(MuchLater);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Name.Should().Be("Novo ime");
        provider.HiddenAtUtc.Should().NotBeNull();
    }

    [Fact]
    public void ReturnChanges_ShouldKeepPendingValues_AndStoreTrimmedComment()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, "Novo ime", "Novi opis", requiresReview: true, Later);

        // Act
        Result result = provider.ReturnChanges("  Ime nije dozvoljeno  ", MuchLater);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.PendingName.Should().Be("Novo ime");
        provider.PendingDescription.Should().Be("Novi opis");
        provider.ChangesSubmittedAtUtc.Should().Be(Later);
        provider.ChangesReturnedAtUtc.Should().Be(MuchLater);
        provider.ChangesReturnComment.Should().Be("Ime nije dozvoljeno");
        provider.Name.Should().Be(LiveName);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void ReturnChanges_ShouldFail_WhenCommentIsBlank(string comment)
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, "Novo ime", LiveDescription, requiresReview: true, Later);

        // Act
        Result result = provider.ReturnChanges(comment, MuchLater);

        // Assert
        result.Error.Should().Be(ProviderErrors.ReturnCommentRequired);
        provider.ChangesReturnedAtUtc.Should().BeNull();
    }

    [Fact]
    public void ReturnChanges_ShouldFail_WhenCommentIsTooLong()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, "Novo ime", LiveDescription, requiresReview: true, Later);

        // Act
        Result result = provider.ReturnChanges(new string('a', Provider.ReturnCommentMaxLength + 1), MuchLater);

        // Assert
        result.Error.Should().Be(ProviderErrors.ReturnCommentTooLong);
    }

    [Fact]
    public void ReturnChanges_ShouldFail_WhenNothingIsPending()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Result result = provider.ReturnChanges("Ime nije dozvoljeno", Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.NoChangesToReturn);
    }

    [Fact]
    public void ReturnChanges_ShouldFail_WhenAlreadyReturned()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, "Novo ime", LiveDescription, requiresReview: true, Later);
        provider.ReturnChanges("Ime nije dozvoljeno", Later).IsSuccess.Should().BeTrue();

        // Act
        Result result = provider.ReturnChanges("Opet", MuchLater);

        // Assert
        result.Error.Should().Be(ProviderErrors.NoChangesToReturn);
    }

    [Fact]
    public void HideBlockAndRestore_ShouldKeepPendingChanges()
    {
        // Arrange
        Provider provider = Published();
        Edit(provider, "Novo ime", LiveDescription, requiresReview: true, Later);

        // Act
        provider.Hide("Provera imena", MuchLater).IsSuccess.Should().BeTrue();
        provider.Block("Ponovljene prijave", MuchLater).IsSuccess.Should().BeTrue();
        provider.Restore(MuchLater).IsSuccess.Should().BeTrue();

        // Assert
        provider.PendingName.Should().Be("Novo ime");
        provider.ChangesSubmittedAtUtc.Should().Be(Later);
    }

    private static Result Edit(Provider provider, string name, string? description, bool requiresReview, DateTime utcNow) =>
        provider.ChangeBasicInfo(
            name, description, "Bulevar oslobođenja 1", provider.CityId, null, cityHasDistricts: false, Location, Phone,
            requiresReview, utcNow);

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
        provider.ChangeVenueDetails(VenueDetails.Create(30, null, 3, 10).Value, UtcNow);
        provider.AddPhotos(UtcNow);
        provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, UtcNow).IsSuccess.Should().BeTrue();

        return provider;
    }

    private static Provider CreateProvider() =>
        Provider.Create(
            "igraonica-zeka", LiveName, ProviderCategory.Venue, LiveDescription, "Bulevar oslobođenja 1",
            Guid.CreateVersion7(), null, cityHasDistricts: false, Location, Phone, isClaimed: true, UtcNow).Value;
}
