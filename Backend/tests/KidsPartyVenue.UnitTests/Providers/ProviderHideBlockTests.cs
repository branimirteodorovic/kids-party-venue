using AwesomeAssertions;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Geography;
using KidsPartyVenue.Domain.Phones;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class ProviderHideBlockTests
{
    private static readonly DateTime UtcNow = DateTime.UtcNow;
    private static readonly DateTime Later = UtcNow.AddHours(1);
    private static readonly PhoneNumber Phone = PhoneNumber.Create("064 123 4567").Value;
    private static readonly GeoCoordinate Location = GeoCoordinate.Create(45.2389, 19.8441).Value;
    private static readonly BookingPolicy Policy = BookingPolicy.Create(DepositType.None, null, null, 7).Value;

    public static TheoryData<ProviderStatus> UnpublishedStatuses =>
        [ProviderStatus.Draft, ProviderStatus.PendingReview, ProviderStatus.ChangesRequested];

    public static TheoryData<ProviderStatus> AllStatuses =>
        [ProviderStatus.Draft, ProviderStatus.PendingReview, ProviderStatus.ChangesRequested, ProviderStatus.Published];

    [Fact]
    public void Hide_ShouldSetReasonAndKeepStatus_WhenPublished()
    {
        // Arrange
        Provider provider = InStatus(ProviderStatus.Published);

        // Act
        Result result = provider.Hide("  Prijava roditelja ", Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.HiddenAtUtc.Should().Be(Later);
        provider.HiddenReason.Should().Be("Prijava roditelja");
        provider.IsBlocked.Should().BeFalse();
        provider.Status.Should().Be(ProviderStatus.Published);
        provider.UpdatedAtUtc.Should().Be(Later);
    }

    [Theory]
    [MemberData(nameof(UnpublishedStatuses))]
    public void Hide_ShouldFail_WhenNotPublished(ProviderStatus status)
    {
        // Arrange
        Provider provider = InStatus(status);

        // Act
        Result result = provider.Hide("Prijava roditelja", Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.NotPublished);
        provider.HiddenAtUtc.Should().BeNull();
    }

    [Fact]
    public void Hide_ShouldFail_WhenAlreadyHidden()
    {
        // Arrange
        Provider provider = InStatus(ProviderStatus.Published);
        provider.Hide("Prvi razlog", UtcNow);

        // Act
        Result result = provider.Hide("Drugi razlog", Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.AlreadyHidden);
        provider.HiddenReason.Should().Be("Prvi razlog");
    }

    [Fact]
    public void Hide_ShouldFail_WhenBlocked()
    {
        // Arrange
        Provider provider = InStatus(ProviderStatus.Published);
        provider.Block("Prevara", UtcNow);

        // Act
        Result result = provider.Hide("Drugi razlog", Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.AlreadyHidden);
        provider.IsBlocked.Should().BeTrue();
        provider.HiddenReason.Should().Be("Prevara");
    }

    [Theory]
    [MemberData(nameof(AllStatuses))]
    public void Block_ShouldHideAndBlockAndKeepStatus_InAnyStatus(ProviderStatus status)
    {
        // Arrange
        Provider provider = InStatus(status);

        // Act
        Result result = provider.Block(" Lažni profil  ", Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.HiddenAtUtc.Should().Be(Later);
        provider.HiddenReason.Should().Be("Lažni profil");
        provider.IsBlocked.Should().BeTrue();
        provider.Status.Should().Be(status);
        provider.UpdatedAtUtc.Should().Be(Later);
    }

    [Fact]
    public void Block_ShouldReplaceHide_WhenHidden()
    {
        // Arrange
        Provider provider = InStatus(ProviderStatus.Published);
        provider.Hide("Prijava roditelja", UtcNow);

        // Act
        Result result = provider.Block("Ponovljene prijave", Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.IsBlocked.Should().BeTrue();
        provider.HiddenAtUtc.Should().Be(Later);
        provider.HiddenReason.Should().Be("Ponovljene prijave");
    }

    [Fact]
    public void Block_ShouldFail_WhenAlreadyBlocked()
    {
        // Arrange
        Provider provider = InStatus(ProviderStatus.Draft);
        provider.Block("Prvi razlog", UtcNow);

        // Act
        Result result = provider.Block("Drugi razlog", Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.AlreadyBlocked);
        provider.HiddenReason.Should().Be("Prvi razlog");
        provider.HiddenAtUtc.Should().Be(UtcNow);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void HideAndBlock_ShouldFail_WhenReasonIsBlank(string? reason)
    {
        // Arrange
        Provider hidden = InStatus(ProviderStatus.Published);
        Provider blocked = InStatus(ProviderStatus.Published);

        // Act
        Result hide = hidden.Hide(reason!, Later);
        Result block = blocked.Block(reason!, Later);

        // Assert
        hide.Error.Should().Be(ProviderErrors.HideReasonRequired);
        block.Error.Should().Be(ProviderErrors.HideReasonRequired);
        hidden.HiddenAtUtc.Should().BeNull();
        blocked.HiddenAtUtc.Should().BeNull();
        blocked.IsBlocked.Should().BeFalse();
    }

    [Fact]
    public void HideAndBlock_ShouldAcceptReason_WhenAtMaxLength()
    {
        // Arrange
        string reason = new('a', Provider.HiddenReasonMaxLength);

        // Act
        Result hide = InStatus(ProviderStatus.Published).Hide(reason, Later);
        Result block = InStatus(ProviderStatus.Published).Block(reason, Later);

        // Assert
        hide.IsSuccess.Should().BeTrue();
        block.IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void HideAndBlock_ShouldFail_WhenReasonIsTooLong()
    {
        // Arrange
        string reason = new('a', Provider.HiddenReasonMaxLength + 1);

        // Act
        Result hide = InStatus(ProviderStatus.Published).Hide(reason, Later);
        Result block = InStatus(ProviderStatus.Published).Block(reason, Later);

        // Assert
        hide.Error.Should().Be(ProviderErrors.HideReasonTooLong);
        block.Error.Should().Be(ProviderErrors.HideReasonTooLong);
    }

    [Fact]
    public void Restore_ShouldClearHide_WhenHidden()
    {
        // Arrange
        Provider provider = InStatus(ProviderStatus.Published);
        provider.Hide("Prijava roditelja", UtcNow);

        // Act
        Result result = provider.Restore(Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.HiddenAtUtc.Should().BeNull();
        provider.HiddenReason.Should().BeNull();
        provider.Status.Should().Be(ProviderStatus.Published);
        provider.UpdatedAtUtc.Should().Be(Later);
    }

    [Fact]
    public void Restore_ShouldClearBlockInOneStep_WhenBlocked()
    {
        // Arrange
        Provider provider = InStatus(ProviderStatus.Published);
        provider.Block("Prevara", UtcNow);

        // Act
        Result result = provider.Restore(Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.IsBlocked.Should().BeFalse();
        provider.HiddenAtUtc.Should().BeNull();
        provider.HiddenReason.Should().BeNull();
    }

    [Fact]
    public void Restore_ShouldFail_WhenNotHidden()
    {
        // Arrange
        Provider provider = InStatus(ProviderStatus.Published);

        // Act
        Result result = provider.Restore(Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.NotHidden);
    }

    [Theory]
    [InlineData(ProviderStatus.Draft)]
    [InlineData(ProviderStatus.ChangesRequested)]
    public void SubmitForReview_ShouldFail_WhenBlocked(ProviderStatus status)
    {
        // Arrange
        Provider provider = InStatus(status);
        provider.Block("Lažni profil", UtcNow);

        // Act
        Result result = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.Blocked);
        provider.Status.Should().Be(status);
    }

    [Fact]
    public void SubmitForReview_ShouldFailWithBlocked_BeforeStatusRule()
    {
        // Arrange
        Provider provider = InStatus(ProviderStatus.Published);
        provider.Block("Prevara", UtcNow);

        // Act
        Result result = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.Blocked);
    }

    [Fact]
    public void SubmitForReview_ShouldSucceed_WhenBlockedDraftIsRestored()
    {
        // Arrange
        Provider provider = InStatus(ProviderStatus.Draft);
        provider.Block("Lažni profil", UtcNow);
        provider.Restore(UtcNow);

        // Act
        Result result = provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Status.Should().Be(ProviderStatus.PendingReview);
    }

    [Fact]
    public void Changes_ShouldSucceed_WhenBlocked()
    {
        // Arrange
        Provider provider = InStatus(ProviderStatus.Draft);
        provider.Block("Lažni profil", UtcNow);

        // Act
        Result policy = provider.ChangeBookingPolicy(Policy, Later);
        Result details = provider.ChangeVenueDetails(CreateVenueDetails(), Later);

        // Assert
        policy.IsSuccess.Should().BeTrue();
        details.IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void Approve_ShouldPublishButKeepBlock_WhenBlockedWhilePending()
    {
        // Arrange
        Provider provider = InStatus(ProviderStatus.PendingReview);
        provider.Block("Provera", UtcNow);

        // Act
        Result result = provider.Approve(Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Status.Should().Be(ProviderStatus.Published);
        provider.IsBlocked.Should().BeTrue();
        provider.HiddenAtUtc.Should().NotBeNull();
    }

    [Fact]
    public void RequestChanges_ShouldSendBackButKeepBlock_WhenBlockedWhilePending()
    {
        // Arrange
        Provider provider = InStatus(ProviderStatus.PendingReview);
        provider.Block("Provera", UtcNow);

        // Act
        Result result = provider.RequestChanges("Dodajte opis", Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Status.Should().Be(ProviderStatus.ChangesRequested);
        provider.IsBlocked.Should().BeTrue();
    }

    private static Provider InStatus(ProviderStatus status)
    {
        Provider provider = Provider.Create(
            "igraonica-zeka", "Igraonica Zeka", ProviderCategory.Venue, null, "Bulevar oslobođenja 1",
            Guid.CreateVersion7(), null, cityHasDistricts: false, Location, Phone, isClaimed: true, UtcNow).Value;
        provider.ChangeBookingPolicy(Policy, UtcNow);
        provider.ChangeVenueDetails(CreateVenueDetails(), UtcNow);
        provider.AddPhotos(UtcNow);

        if (status == ProviderStatus.Draft)
        {
            return provider;
        }

        provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, UtcNow).IsSuccess.Should().BeTrue();
        Result decision = status switch
        {
            ProviderStatus.PendingReview => Result.Success(),
            ProviderStatus.ChangesRequested => provider.RequestChanges("Dodajte opis", UtcNow),
            ProviderStatus.Published => provider.Approve(UtcNow),
            _ => throw new ArgumentOutOfRangeException(nameof(status))
        };
        decision.IsSuccess.Should().BeTrue();

        return provider;
    }

    private static VenueDetails CreateVenueDetails() =>
        VenueDetails.Create(30, null, 3, 10).Value;
}
