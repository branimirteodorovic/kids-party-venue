using AwesomeAssertions;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Geography;
using KidsPartyVenue.Domain.Phones;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class ProviderReviewTests
{
    private static readonly DateTime UtcNow = DateTime.UtcNow;
    private static readonly DateTime Later = UtcNow.AddHours(1);
    private static readonly PhoneNumber Phone = PhoneNumber.Create("064 123 4567").Value;
    private static readonly GeoCoordinate Location = GeoCoordinate.Create(45.2389, 19.8441).Value;
    private static readonly BookingPolicy Policy = BookingPolicy.Create(DepositType.None, null, null, 7).Value;

    [Fact]
    public void SubmitForReview_ShouldMoveToPendingReview_WhenDraftIsComplete()
    {
        // Arrange
        Provider provider = CompleteProvider();

        // Act
        Result result = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Status.Should().Be(ProviderStatus.PendingReview);
        provider.SubmittedAtUtc.Should().Be(Later);
        provider.UpdatedAtUtc.Should().Be(Later);
    }

    [Fact]
    public void SubmitForReview_ShouldKeepNotes_WhenChangesWereRequested()
    {
        // Arrange
        Provider provider = Pending();
        provider.RequestChanges("Dodajte fotografije", UtcNow);

        // Act
        Result result = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Status.Should().Be(ProviderStatus.PendingReview);
        provider.ReviewNotes.Should().Be("Dodajte fotografije");
    }

    [Fact]
    public void SubmitForReview_ShouldFail_WhenAlreadyPending()
    {
        // Arrange
        Provider provider = Pending();

        // Act
        Result result = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.NotSubmittable);
    }

    [Fact]
    public void SubmitForReview_ShouldFail_WhenPublished()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Result result = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.NotSubmittable);
    }

    [Fact]
    public void SubmitForReview_ShouldFail_WhenNoOwnerIsConfirmed()
    {
        // Arrange: also incomplete, which is checked later
        Provider provider = CreateProvider(withPhone: false);

        // Act
        Result result = provider.SubmitForReview(ownersUnconfirmed: true, hasActiveOffering: true, Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.OwnerEmailNotConfirmed);
        provider.Status.Should().Be(ProviderStatus.Draft);
        provider.SubmittedAtUtc.Should().BeNull();
    }

    [Fact]
    public void SubmitForReview_ShouldCheckStatusBeforeOwners()
    {
        // Arrange
        Provider provider = Pending();

        // Act
        Result result = provider.SubmitForReview(ownersUnconfirmed: true, hasActiveOffering: true, Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.NotSubmittable);
    }

    [Fact]
    public void SubmitForReview_ShouldFailWithBookingPolicyFirst_WhenNothingIsSet()
    {
        // Arrange
        Provider provider = CreateProvider(withPhone: false);

        // Act
        Result result = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.BookingPolicyRequired);
        provider.Status.Should().Be(ProviderStatus.Draft);
        provider.SubmittedAtUtc.Should().BeNull();
    }

    [Fact]
    public void SubmitForReview_ShouldFailWithVenueDetails_WhenPolicyIsSetButDetailsAreNot()
    {
        // Arrange
        Provider provider = CreateProvider(withPhone: false);
        provider.ChangeBookingPolicy(Policy, UtcNow);

        // Act
        Result result = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.VenueDetailsRequired);
    }

    [Fact]
    public void SubmitForReview_ShouldFailWithPhone_WhenOnlyPhoneIsMissing()
    {
        // Arrange
        Provider provider = CreateProvider(withPhone: false);
        provider.ChangeBookingPolicy(Policy, UtcNow);
        provider.ChangeVenueDetails(CreateVenueDetails(), UtcNow);

        // Act
        Result result = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.PhoneRequired);
    }

    [Fact]
    public void SubmitForReview_ShouldFailWithOffering_WhenVenueHasNoActiveOffering()
    {
        // Arrange
        Provider provider = CompleteProvider();

        // Act
        Result result = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: false, Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.OfferingRequired);
        provider.Status.Should().Be(ProviderStatus.Draft);
    }

    [Fact]
    public void SubmitForReview_ShouldNotRequireVenueDetailsOrOffering_WhenProviderIsNotVenue()
    {
        // Arrange
        Provider provider = CreateProvider(category: ProviderCategory.Catering);
        provider.ChangeBookingPolicy(Policy, UtcNow);
        provider.AddPhotos(UtcNow);

        // Act
        Result result = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: false, Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void Approve_ShouldPublishAndClearNotes_WhenPending()
    {
        // Arrange
        Provider provider = Pending();
        provider.RequestChanges("Dodajte opis", UtcNow);
        provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, UtcNow);

        // Act
        Result result = provider.Approve(Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Status.Should().Be(ProviderStatus.Published);
        provider.ReviewNotes.Should().BeNull();
        provider.ReviewedAtUtc.Should().Be(Later);
        provider.UpdatedAtUtc.Should().Be(Later);
    }

    [Fact]
    public void Approve_ShouldFail_WhenDraft()
    {
        // Arrange
        Provider provider = CompleteProvider();

        // Act
        Result result = provider.Approve(Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.NotPendingReview);
        provider.Status.Should().Be(ProviderStatus.Draft);
    }

    [Fact]
    public void RequestChanges_ShouldStoreTrimmedNotes_WhenPending()
    {
        // Arrange
        Provider provider = Pending();

        // Act
        Result result = provider.RequestChanges("  Dodajte opis  ", Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Status.Should().Be(ProviderStatus.ChangesRequested);
        provider.ReviewNotes.Should().Be("Dodajte opis");
        provider.ReviewedAtUtc.Should().Be(Later);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void RequestChanges_ShouldFail_WhenNotesAreBlank(string? notes)
    {
        // Arrange
        Provider provider = Pending();

        // Act
        Result result = provider.RequestChanges(notes!, Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.ReviewNotesRequired);
        provider.Status.Should().Be(ProviderStatus.PendingReview);
    }

    [Fact]
    public void RequestChanges_ShouldAcceptNotes_WhenAtMaxLength()
    {
        // Arrange
        Provider provider = Pending();

        // Act
        Result result = provider.RequestChanges(new string('a', Provider.ReviewNotesMaxLength), Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void RequestChanges_ShouldFail_WhenNotesAreTooLong()
    {
        // Arrange
        Provider provider = Pending();

        // Act
        Result result = provider.RequestChanges(new string('a', Provider.ReviewNotesMaxLength + 1), Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.ReviewNotesTooLong);
    }

    [Fact]
    public void RequestChanges_ShouldFail_WhenPublished()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Result result = provider.RequestChanges("Dodajte opis", Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.NotPendingReview);
    }

    [Fact]
    public void Changes_ShouldFailWithInReview_WhenPending()
    {
        // Arrange
        Provider provider = Pending();

        // Act
        Result basicInfo = provider.ChangeBasicInfo(
            "Novo ime", null, "Adresa 1", provider.CityId, null, cityHasDistricts: false, Location, Phone, requiresReview: false, Later);
        Result policy = provider.ChangeBookingPolicy(Policy, Later);
        Result details = provider.ChangeVenueDetails(CreateVenueDetails(), Later);
        Result amenities = provider.ChangeAmenities([], Later);
        Result answers = provider.ChangeVenueAnswers(
            VenueAnswers.Create(BringOwnRule.Free, null, null, null, null, null, null, null, null).Value, [], Later);

        // Assert
        basicInfo.Error.Should().Be(ProviderErrors.InReview);
        policy.Error.Should().Be(ProviderErrors.InReview);
        details.Error.Should().Be(ProviderErrors.InReview);
        amenities.Error.Should().Be(ProviderErrors.InReview);
        answers.Error.Should().Be(ProviderErrors.InReview);
        provider.ChangeProfileFacts("Liman", null, null, null, Later).Error.Should().Be(ProviderErrors.InReview);
        provider.ChangeHighlights([], Later).Error.Should().Be(ProviderErrors.InReview);
        provider.ChangeExtras([], Later).Error.Should().Be(ProviderErrors.InReview);
        provider.VenueAnswers.Should().BeNull();
        provider.UpdatedAtUtc.Should().Be(UtcNow);
    }

    [Fact]
    public void Changes_ShouldSucceed_WhenPublishedAndHidden()
    {
        // Arrange
        Provider provider = Published();
        provider.Hide("Prijava roditelja", UtcNow);

        // Act
        Result policy = provider.ChangeBookingPolicy(Policy, Later);
        Result details = provider.ChangeVenueDetails(CreateVenueDetails(), Later);

        // Assert
        policy.IsSuccess.Should().BeTrue();
        details.IsSuccess.Should().BeTrue();
    }

    private static Provider Published()
    {
        Provider provider = Pending();
        provider.Approve(UtcNow).IsSuccess.Should().BeTrue();

        return provider;
    }

    private static Provider Pending()
    {
        Provider provider = CompleteProvider();
        provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, UtcNow).IsSuccess.Should().BeTrue();

        return provider;
    }

    private static Provider CompleteProvider()
    {
        Provider provider = CreateProvider();
        provider.ChangeBookingPolicy(Policy, UtcNow);
        provider.ChangeVenueDetails(CreateVenueDetails(), UtcNow);
        provider.AddPhotos(UtcNow);

        return provider;
    }

    private static Provider CreateProvider(ProviderCategory category = ProviderCategory.Venue, bool withPhone = true) =>
        Provider.Create(
            "igraonica-zeka", "Igraonica Zeka", category, null, "Bulevar oslobođenja 1", Guid.CreateVersion7(), null,
            cityHasDistricts: false, Location, withPhone ? Phone : null, isClaimed: true, UtcNow).Value;

    private static VenueDetails CreateVenueDetails() =>
        VenueDetails.Create(30, null, 3, 10).Value;
}
