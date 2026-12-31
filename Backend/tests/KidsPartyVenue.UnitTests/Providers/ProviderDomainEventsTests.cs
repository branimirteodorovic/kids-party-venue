using AwesomeAssertions;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Amenities;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Geography;
using KidsPartyVenue.Domain.Phones;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class ProviderDomainEventsTests
{
    private static readonly DateTime UtcNow = DateTime.UtcNow;
    private static readonly DateTime Later = UtcNow.AddHours(1);
    private static readonly PhoneNumber Phone = PhoneNumber.Create("064 123 4567").Value;
    private static readonly GeoCoordinate Location = GeoCoordinate.Create(45.2389, 19.8441).Value;
    private static readonly BookingPolicy Policy = BookingPolicy.Create(DepositType.None, null, null, 7).Value;

    [Fact]
    public void Approve_ShouldRaiseApproved_WhenPendingReview()
    {
        // Arrange
        Provider provider = Pending();

        // Act
        provider.Approve(Later).IsSuccess.Should().BeTrue();

        // Assert
        SingleEventOf(provider).Should().Be(new ProviderApprovedDomainEvent(provider.Id, Later));
    }

    [Fact]
    public void RequestChanges_ShouldRaiseChangesRequested_WithTrimmedNotes()
    {
        // Arrange
        Provider provider = Pending();

        // Act
        provider.RequestChanges("  Dodajte opis ", Later).IsSuccess.Should().BeTrue();

        // Assert
        SingleEventOf(provider).Should().Be(new ProviderChangesRequestedDomainEvent(provider.Id, "Dodajte opis", Later));
    }

    [Fact]
    public void ApproveChanges_ShouldRaisePendingChangesApproved_WhenChangesWait()
    {
        // Arrange
        Provider provider = WithPendingChanges();

        // Act
        provider.ApproveChanges(Later).IsSuccess.Should().BeTrue();

        // Assert
        SingleEventOf(provider).Should().Be(new ProviderPendingChangesApprovedDomainEvent(provider.Id, Later));
    }

    [Fact]
    public void ReturnChanges_ShouldRaisePendingChangesReturned_WithTrimmedComment()
    {
        // Arrange
        Provider provider = WithPendingChanges();

        // Act
        provider.ReturnChanges("  Ime nije dozvoljeno ", Later).IsSuccess.Should().BeTrue();

        // Assert
        SingleEventOf(provider).Should().Be(
            new ProviderPendingChangesReturnedDomainEvent(provider.Id, "Ime nije dozvoljeno", Later));
    }

    [Fact]
    public void Hide_ShouldRaiseHidden_WithTrimmedReason()
    {
        // Arrange
        Provider provider = Published();

        // Act
        provider.Hide("  Prijava roditelja ", Later).IsSuccess.Should().BeTrue();

        // Assert
        SingleEventOf(provider).Should().Be(new ProviderHiddenDomainEvent(provider.Id, "Prijava roditelja", Later));
    }

    [Fact]
    public void Block_ShouldRaiseBlocked_WithTrimmedReason()
    {
        // Arrange
        Provider provider = Published();

        // Act
        provider.Block("  Lažni profil ", Later).IsSuccess.Should().BeTrue();

        // Assert
        SingleEventOf(provider).Should().Be(new ProviderBlockedDomainEvent(provider.Id, "Lažni profil", Later));
    }

    [Fact]
    public void Block_ShouldRaiseOnlyBlocked_WhenProfileIsHidden()
    {
        // Arrange
        Provider provider = Published();
        provider.Hide("Prijava roditelja", UtcNow).IsSuccess.Should().BeTrue();
        provider.ClearDomainEvents();

        // Act
        provider.Block("Ponovljene prijave", Later).IsSuccess.Should().BeTrue();

        // Assert
        SingleEventOf(provider).Should().Be(new ProviderBlockedDomainEvent(provider.Id, "Ponovljene prijave", Later));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void Restore_ShouldRaiseRestored_SayingWhetherItWasBlocked(bool wasBlocked)
    {
        // Arrange
        Provider provider = Published();
        Result undone = wasBlocked ? provider.Block("Prevara", UtcNow) : provider.Hide("Prijava roditelja", UtcNow);
        undone.IsSuccess.Should().BeTrue();
        provider.ClearDomainEvents();

        // Act
        provider.Restore(Later).IsSuccess.Should().BeTrue();

        // Assert
        SingleEventOf(provider).Should().Be(new ProviderRestoredDomainEvent(provider.Id, wasBlocked, Later));
    }

    [Fact]
    public void FailedDecisions_ShouldRaiseNothing()
    {
        // Arrange: a draft that isn't hidden and has nothing waiting fails five of the decisions
        Provider draft = Draft();
        Provider blocked = Draft();
        blocked.Block("Prevara", UtcNow).IsSuccess.Should().BeTrue();
        blocked.ClearDomainEvents();

        // Act
        Result[] results =
        [
            draft.Approve(Later),
            draft.RequestChanges("Dodajte opis", Later),
            draft.ApproveChanges(Later),
            draft.ReturnChanges("Ime nije dozvoljeno", Later),
            draft.Restore(Later),
            draft.Hide("Prijava roditelja", Later),
            draft.Block("   ", Later),
            blocked.Block("Drugi razlog", Later)
        ];

        // Assert
        results.Should().OnlyContain(result => result.IsFailure);
        draft.DomainEvents.Should().BeEmpty();
        blocked.DomainEvents.Should().BeEmpty();
    }

    [Fact]
    public void CreateSubmitAndEdits_ShouldRaiseNothing()
    {
        // Arrange
        Provider provider = Draft();
        Guid ownerId = Guid.CreateVersion7();
        Guid secondOwnerId = Guid.CreateVersion7();

        // Act
        Result[] results =
        [
            provider.ChangeProfileFacts("Liman 2", null, null, null, UtcNow),
            provider.ChangeHighlights([new HighlightText("trees", "Dvorište", null)], UtcNow),
            provider.ChangeExtras([new ExtraText(null, "Torta", null, 3000m)], UtcNow),
            provider.ChangeVenueAnswers(
                VenueAnswers.Create(null, null, null, null, null, null, null, null, null).Value, [new QuestionAndAnswer("Pitanje", "Odgovor")], UtcNow),
            provider.ChangeAmenities(Array.Empty<Amenity>(), UtcNow),
            provider.AddMember(ownerId, ProviderMemberRole.Owner, UtcNow),
            provider.AddMember(secondOwnerId, ProviderMemberRole.Owner, UtcNow),
            provider.RemoveMember(secondOwnerId, UtcNow),
            provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, UtcNow)
        ];

        // Assert
        results.Should().OnlyContain(result => result.IsSuccess);
        provider.DomainEvents.Should().BeEmpty();
    }

    [Fact]
    public void ChangeBasicInfo_ShouldRaiseNothing_WhenChangesStartWaiting()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Rename(provider);

        // Assert
        provider.HasPendingChanges.Should().BeTrue();
        provider.DomainEvents.Should().BeEmpty();
    }

    [Fact]
    public void DomainEvents_ShouldKeepOrderUntilCleared()
    {
        // Arrange
        Provider provider = Published();

        // Act
        provider.Hide("Prijava roditelja", UtcNow).IsSuccess.Should().BeTrue();
        provider.Restore(Later).IsSuccess.Should().BeTrue();

        // Assert
        provider.DomainEvents.Select(e => e.GetType()).Should().Equal(
            typeof(ProviderHiddenDomainEvent), typeof(ProviderRestoredDomainEvent));
        provider.ClearDomainEvents();
        provider.DomainEvents.Should().BeEmpty();
    }

    private static IDomainEvent SingleEventOf(Provider provider) =>
        provider.DomainEvents.Should().ContainSingle().Subject;

    private static void Rename(Provider provider) =>
        provider.ChangeBasicInfo(
            "Igraonica Zeka i Prijatelji", null, "Bulevar oslobođenja 1", provider.CityId, null, cityHasDistricts: false,
            Location, Phone, requiresReview: true, UtcNow).IsSuccess.Should().BeTrue();

    private static Provider WithPendingChanges()
    {
        Provider provider = Published();
        Rename(provider);

        return provider;
    }

    private static Provider Published()
    {
        Provider provider = Pending();
        provider.Approve(UtcNow).IsSuccess.Should().BeTrue();
        provider.ClearDomainEvents();

        return provider;
    }

    private static Provider Pending()
    {
        Provider provider = Draft();
        provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, UtcNow).IsSuccess.Should().BeTrue();

        return provider;
    }

    // Ready to submit: it has a booking policy, venue details, a phone and photos
    private static Provider Draft()
    {
        Provider provider = Provider.Create(
            "igraonica-zeka", "Igraonica Zeka", ProviderCategory.Venue, null, "Bulevar oslobođenja 1",
            Guid.CreateVersion7(), null, cityHasDistricts: false, Location, Phone, isClaimed: true, UtcNow).Value;
        provider.ChangeBookingPolicy(Policy, UtcNow).IsSuccess.Should().BeTrue();
        provider.ChangeVenueDetails(VenueDetails.Create(30, null, 3, 10).Value, UtcNow).IsSuccess.Should().BeTrue();
        provider.AddPhotos(UtcNow);

        return provider;
    }
}
