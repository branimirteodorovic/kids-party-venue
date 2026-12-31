using AwesomeAssertions;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Geography;
using KidsPartyVenue.Domain.Phones;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class ProviderMediaTests
{
    private const string LiveName = "Igraonica Zeka";

    private static readonly DateTime UtcNow = DateTime.UtcNow;
    private static readonly DateTime Later = UtcNow.AddHours(1);
    private static readonly DateTime MuchLater = UtcNow.AddHours(2);
    private static readonly PhoneNumber Phone = PhoneNumber.Create("064 123 4567").Value;
    private static readonly GeoCoordinate Location = GeoCoordinate.Create(45.2389, 19.8441).Value;

    [Fact]
    public void AddMedia_ShouldAddAtTheEnd()
    {
        // Arrange
        Provider provider = Draft(photos: 2);
        Guid mediaId = Guid.CreateVersion7();

        // Act
        Result<ProviderMedia> result = provider.AddMedia(mediaId, 1600, 900, requiresReview: true, Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        ProviderMedia media = provider.Media.Last();
        result.Value.Should().BeSameAs(media);
        media.Id.Should().Be(mediaId);
        media.ProviderId.Should().Be(provider.Id);
        media.Position.Should().Be(2);
        media.Caption.Should().BeNull();
        (media.Width, media.Height).Should().Be((1600, 900));
        media.CreatedAtUtc.Should().Be(Later);
        provider.UpdatedAtUtc.Should().Be(Later);
    }

    [Fact]
    public void AddMedia_ShouldFail_WhenThereAreTooMany()
    {
        // Arrange
        Provider provider = Draft(photos: ProviderMedia.MaxCount - 1);

        // Act
        Result last = Add(provider, requiresReview: false, Later);
        Result tooMany = Add(provider, requiresReview: false, MuchLater);

        // Assert
        last.IsSuccess.Should().BeTrue();
        tooMany.Error.Should().Be(ProviderErrors.TooManyMedia);
        provider.Media.Should().HaveCount(ProviderMedia.MaxCount);
        provider.UpdatedAtUtc.Should().Be(Later);
    }

    [Fact]
    public void AddMedia_ShouldCountWaitingPhotos_WhenCheckingTheLimit()
    {
        // Arrange
        Provider provider = Published();
        while (provider.Media.Count < ProviderMedia.MaxCount)
        {
            Add(provider, requiresReview: true, UtcNow).IsSuccess.Should().BeTrue();
        }

        // Act
        Result result = Add(provider, requiresReview: true, Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.TooManyMedia);
    }

    [Fact]
    public void AddMedia_ShouldWaitForAdmin_WhenMemberUploadsToPublishedProfile()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Add(provider, requiresReview: true, Later).IsSuccess.Should().BeTrue();

        // Assert
        provider.Media.Last().IsPending.Should().BeTrue();
        provider.Media.Count(m => m.IsPending).Should().Be(1);
        provider.HasPendingChanges.Should().BeTrue();
        provider.ChangesSubmittedAtUtc.Should().Be(Later);
        provider.Status.Should().Be(ProviderStatus.Published);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void AddMedia_ShouldWaitForAdmin_WhenPublishedProfileIsHiddenOrBlocked(bool block)
    {
        // Arrange
        Provider provider = Published();
        (block ? provider.Block("Provera", UtcNow) : provider.Hide("Provera", UtcNow)).IsSuccess.Should().BeTrue();

        // Act
        Add(provider, requiresReview: true, Later).IsSuccess.Should().BeTrue();

        // Assert
        provider.Media.Last().IsPending.Should().BeTrue();
    }

    [Fact]
    public void AddMedia_ShouldNotWait_WhenAdminUploadsToPublishedProfile()
    {
        // Arrange
        Provider provider = Published();

        // Act
        Add(provider, requiresReview: false, Later).IsSuccess.Should().BeTrue();

        // Assert
        provider.Media.Should().OnlyContain(m => !m.IsPending);
        provider.HasPendingChanges.Should().BeFalse();
        provider.ChangesSubmittedAtUtc.Should().BeNull();
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void AddMedia_ShouldNotWait_WhenProfileIsNotPublishedYet(bool changesRequested)
    {
        // Arrange
        Provider provider = changesRequested ? InReview() : Draft();
        if (changesRequested)
        {
            provider.RequestChanges("Dodajte slike", UtcNow).IsSuccess.Should().BeTrue();
        }

        // Act
        Add(provider, requiresReview: true, Later).IsSuccess.Should().BeTrue();

        // Assert
        provider.Media.Last().IsPending.Should().BeFalse();
        provider.HasPendingChanges.Should().BeFalse();
    }

    [Fact]
    public void MediaChanges_ShouldFailWithInReview_WhenPending()
    {
        // Arrange
        Provider provider = InReview();
        List<MediaCaption> captions = Captions(provider);

        // Act
        Result add = Add(provider, requiresReview: true, Later);
        Result change = provider.ChangeMedia(captions, Later);
        Result remove = provider.RemoveMedia(captions[0].Id, Later);

        // Assert
        add.Error.Should().Be(ProviderErrors.InReview);
        change.Error.Should().Be(ProviderErrors.InReview);
        remove.Error.Should().Be(ProviderErrors.InReview);
        provider.Media.Should().HaveCount(captions.Count);
        provider.UpdatedAtUtc.Should().Be(UtcNow);
    }

    [Fact]
    public void RemoveMedia_ShouldCloseTheGapAndRaiseEvent_WhenPhotoIsPublic()
    {
        // Arrange
        Provider provider = Published();
        List<Guid> ids = provider.Media.Select(m => m.Id).ToList();

        // Act
        Result result = provider.RemoveMedia(ids[0], Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Media.Select(m => (m.Id, m.Position)).Should().Equal((ids[1], 0), (ids[2], 1));
        provider.HasPendingChanges.Should().BeFalse();
        provider.ChangesSubmittedAtUtc.Should().BeNull();
        provider.UpdatedAtUtc.Should().Be(Later);
        provider.DomainEvents.Should().ContainSingle()
            .Which.Should().Be(new ProviderMediaRemovedDomainEvent(provider.Id, ids[0], Later));
    }

    [Fact]
    public void RemoveMedia_ShouldFail_WhenPhotoIsUnknown()
    {
        // Arrange
        Provider provider = Draft(photos: 1);

        // Act
        Result result = provider.RemoveMedia(Guid.CreateVersion7(), Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.MediaNotFound);
        provider.Media.Should().ContainSingle();
        provider.DomainEvents.Should().BeEmpty();
    }

    [Fact]
    public void RemoveMedia_ShouldEndThePendingSet_WhenItWasTheLastWaitingChange()
    {
        // Arrange
        Provider provider = Published();
        Add(provider, requiresReview: true, UtcNow);
        provider.ReturnChanges("Slika je mutna", UtcNow).IsSuccess.Should().BeTrue();

        // Act
        provider.RemoveMedia(provider.Media.Last().Id, Later).IsSuccess.Should().BeTrue();

        // Assert
        provider.HasPendingChanges.Should().BeFalse();
        provider.ChangesSubmittedAtUtc.Should().BeNull();
        provider.ChangesReturnedAtUtc.Should().BeNull();
        provider.ChangesReturnComment.Should().BeNull();
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void RemoveMedia_ShouldResubmit_WhenSomethingElseIsStillWaiting(bool nameIsWaiting)
    {
        // Arrange
        Provider provider = Published();
        Add(provider, requiresReview: true, UtcNow);
        if (nameIsWaiting)
        {
            Rename(provider, "Novo ime", UtcNow);
        }
        else
        {
            Add(provider, requiresReview: true, UtcNow);
        }

        provider.ReturnChanges("Slika je mutna", UtcNow).IsSuccess.Should().BeTrue();

        // Act
        provider.RemoveMedia(provider.Media.First(m => m.IsPending).Id, Later).IsSuccess.Should().BeTrue();

        // Assert
        provider.HasPendingChanges.Should().BeTrue();
        provider.ChangesSubmittedAtUtc.Should().Be(Later);
        provider.ChangesReturnedAtUtc.Should().BeNull();
        provider.ChangesReturnComment.Should().BeNull();
    }

    [Fact]
    public void AddMedia_ShouldResubmit_WhenChangesWereReturned()
    {
        // Arrange
        Provider provider = Published();
        Add(provider, requiresReview: true, UtcNow);
        provider.ReturnChanges("Slika je mutna", UtcNow).IsSuccess.Should().BeTrue();

        // Act
        Add(provider, requiresReview: true, Later).IsSuccess.Should().BeTrue();

        // Assert
        provider.ChangesSubmittedAtUtc.Should().Be(Later);
        provider.ChangesReturnedAtUtc.Should().BeNull();
        provider.ChangesReturnComment.Should().BeNull();
    }

    [Fact]
    public void ChangeBasicInfo_ShouldKeepPhotosWaiting_WhenPendingNameIsWithdrawn()
    {
        // Arrange
        Provider provider = Published();
        Add(provider, requiresReview: true, UtcNow);
        Rename(provider, "Novo ime", UtcNow);

        // Act
        Rename(provider, LiveName, Later);

        // Assert
        provider.PendingName.Should().BeNull();
        provider.Media.Last().IsPending.Should().BeTrue();
        provider.HasPendingChanges.Should().BeTrue();
        provider.ChangesSubmittedAtUtc.Should().Be(Later);
    }

    [Fact]
    public void ApproveChanges_ShouldPublishPhotosAndTexts()
    {
        // Arrange
        Provider provider = Published();
        Add(provider, requiresReview: true, UtcNow);
        Rename(provider, "Novo ime", UtcNow);

        // Act
        Result result = provider.ApproveChanges(Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Name.Should().Be("Novo ime");
        provider.Media.Should().OnlyContain(m => !m.IsPending);
        provider.HasPendingChanges.Should().BeFalse();
        provider.ChangesSubmittedAtUtc.Should().BeNull();
    }

    [Fact]
    public void ReturnChanges_ShouldKeepPhotosWaiting_WhenOnlyPhotosArePending()
    {
        // Arrange
        Provider provider = Published();
        Add(provider, requiresReview: true, UtcNow);

        // Act
        Result result = provider.ReturnChanges("Slika je mutna", Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Media.Last().IsPending.Should().BeTrue();
        provider.ChangesReturnComment.Should().Be("Slika je mutna");
        provider.ApproveChanges(MuchLater).Error.Should().Be(ProviderErrors.NoChangesToApprove);
    }

    [Fact]
    public void ChangeMedia_ShouldSetOrderAndTrimmedCaptions()
    {
        // Arrange
        Provider provider = Draft(photos: 3);
        List<Guid> ids = provider.Media.Select(m => m.Id).ToList();
        string longest = new('a', ProviderMedia.CaptionMaxLength);

        // Act
        Result result = provider.ChangeMedia(
            [new MediaCaption(ids[2], "  Sala  "), new MediaCaption(ids[0], "   "), new MediaCaption(ids[1], $" {longest} ")], Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Media.Select(m => (m.Id, m.Position, m.Caption)).Should().Equal(
            (ids[2], 0, "Sala"), (ids[0], 1, null), (ids[1], 2, longest));
        provider.UpdatedAtUtc.Should().Be(Later);
    }

    [Fact]
    public void ChangeMedia_ShouldLeaveThePendingSetAlone()
    {
        // Arrange
        Provider provider = Published();
        Add(provider, requiresReview: true, UtcNow);
        provider.ReturnChanges("Slika je mutna", UtcNow).IsSuccess.Should().BeTrue();
        Guid pendingId = provider.Media.Last().Id;

        // Act
        provider.ChangeMedia(Enumerable.Reverse(Captions(provider)).ToList(), Later).IsSuccess.Should().BeTrue();

        // Assert
        provider.Media.First().Id.Should().Be(pendingId);
        provider.Media.First().IsPending.Should().BeTrue();
        provider.ChangesSubmittedAtUtc.Should().Be(UtcNow);
        provider.ChangesReturnComment.Should().Be("Slika je mutna");
    }

    [Fact]
    public void ChangeMedia_ShouldFail_WhenCaptionIsTooLong()
    {
        // Arrange
        Provider provider = Draft(photos: 1);

        // Act
        Result result = provider.ChangeMedia(
            [new MediaCaption(provider.Media.Single().Id, new string('a', ProviderMedia.CaptionMaxLength + 1))], Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.MediaCaptionTooLong);
        provider.Media.Single().Caption.Should().BeNull();
    }

    [Theory]
    [InlineData("missing")]
    [InlineData("repeated")]
    [InlineData("unknown")]
    [InlineData("extra")]
    public void ChangeMedia_ShouldFail_WhenListIsNotTheCurrentPhotos(string problem)
    {
        // Arrange
        Provider provider = Draft(photos: 2);
        List<MediaCaption> captions = Captions(provider);
        List<MediaCaption> sent = problem switch
        {
            "missing" => [captions[0]],
            "repeated" => [captions[0], captions[0]],
            "unknown" => [captions[0], new MediaCaption(Guid.CreateVersion7(), null)],
            _ => [.. captions, captions[1]]
        };

        // Act
        Result result = provider.ChangeMedia(sent, Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.MediaMismatch);
        provider.UpdatedAtUtc.Should().Be(UtcNow);
    }

    [Fact]
    public void SubmitForReview_ShouldFailWithPhotos_WhenThereAreTooFew()
    {
        // Arrange
        Provider provider = Draft(photos: ProviderMedia.MinCountForReview - 1);

        // Act
        Result withoutOffering = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: false, Later);
        Result tooFew = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, Later);
        Add(provider, requiresReview: true, Later);
        Result enough = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, Later);

        // Assert
        withoutOffering.Error.Should().Be(ProviderErrors.OfferingRequired);
        tooFew.Error.Should().Be(ProviderErrors.PhotosRequired);
        enough.IsSuccess.Should().BeTrue();
    }

    private static Result Add(Provider provider, bool requiresReview, DateTime utcNow) =>
        provider.AddMedia(Guid.CreateVersion7(), 1600, 1200, requiresReview, utcNow);

    private static void Rename(Provider provider, string name, DateTime utcNow) =>
        provider.ChangeBasicInfo(
            name, null, "Bulevar oslobođenja 1", provider.CityId, null, cityHasDistricts: false, Location, Phone,
            requiresReview: true, utcNow).IsSuccess.Should().BeTrue();

    private static List<MediaCaption> Captions(Provider provider) =>
        provider.Media.Select(m => new MediaCaption(m.Id, m.Caption)).ToList();

    private static Provider Published()
    {
        Provider provider = InReview();
        provider.Approve(UtcNow).IsSuccess.Should().BeTrue();
        provider.ClearDomainEvents();

        return provider;
    }

    private static Provider InReview()
    {
        Provider provider = Draft(ProviderMedia.MinCountForReview);
        provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, UtcNow).IsSuccess.Should().BeTrue();

        return provider;
    }

    private static Provider Draft(int photos = 0)
    {
        Provider provider = Provider.Create(
            "igraonica-zeka", LiveName, ProviderCategory.Venue, null, "Bulevar oslobođenja 1", Guid.CreateVersion7(), null,
            cityHasDistricts: false, Location, Phone, isClaimed: true, UtcNow).Value;
        provider.ChangeBookingPolicy(BookingPolicy.Create(DepositType.None, null, null, 7).Value, UtcNow);
        provider.ChangeVenueDetails(VenueDetails.Create(30, null, 3, 10).Value, UtcNow);
        provider.AddPhotos(UtcNow, photos);

        return provider;
    }
}
