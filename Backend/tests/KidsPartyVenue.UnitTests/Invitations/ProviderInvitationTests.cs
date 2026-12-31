using AwesomeAssertions;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Invitations;

public sealed class ProviderInvitationTests
{
    private static readonly DateTime Now = new(2026, 10, 5, 12, 0, 0, DateTimeKind.Utc);
    private static readonly DateTime Expiry = Now.AddDays(7);

    [Fact]
    public void Create_ShouldBeValidForSevenDays()
    {
        // Arrange
        var providerId = Guid.CreateVersion7();
        var adminId = Guid.CreateVersion7();

        // Act
        ProviderInvitation invitation = ProviderInvitation.Create(
            providerId, "HASH", " ana@example.test ", Language.En, adminId, Now).Value;

        // Assert
        invitation.ProviderId.Should().Be(providerId);
        invitation.InvitedByUserId.Should().Be(adminId);
        invitation.TokenHash.Should().Be("HASH");
        invitation.Email.Should().Be("ana@example.test");
        invitation.Language.Should().Be(Language.En);
        invitation.CreatedAtUtc.Should().Be(Now);
        invitation.ExpiresAtUtc.Should().Be(Expiry);
        invitation.GetStatus(Now).Should().Be(InvitationStatus.Sent);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(257)]
    public void Create_ShouldFail_WhenEmailHasAWrongLength(int length)
    {
        // Act
        Result<ProviderInvitation> result = ProviderInvitation.Create(
            Guid.CreateVersion7(), "HASH", new string('a', length), Language.Sr, Guid.CreateVersion7(), Now);

        // Assert
        result.Error.Should().Be(InvitationErrors.InvalidEmail);
    }

    [Fact]
    public void Create_ShouldFail_WhenLanguageIsUnknown()
    {
        // Act
        Result<ProviderInvitation> result = ProviderInvitation.Create(
            Guid.CreateVersion7(), "HASH", null, (Language)99, Guid.CreateVersion7(), Now);

        // Assert
        result.Error.Should().Be(LocalizationErrors.UnsupportedLanguage);
    }

    [Fact]
    public void Open_ShouldKeepTheFirstTime()
    {
        // Arrange
        ProviderInvitation invitation = NewInvitation();

        // Act
        invitation.Open(Now.AddHours(1)).IsSuccess.Should().BeTrue();
        invitation.Open(Now.AddHours(2)).IsSuccess.Should().BeTrue();

        // Assert
        invitation.OpenedAtUtc.Should().Be(Now.AddHours(1));
        invitation.GetStatus(Now.AddHours(2)).Should().Be(InvitationStatus.Opened);
    }

    [Fact]
    public void Open_ShouldBeRecorded_WhenExpired()
    {
        // Arrange
        ProviderInvitation invitation = NewInvitation();

        // Act
        Result result = invitation.Open(Expiry.AddDays(1));

        // Assert
        result.IsSuccess.Should().BeTrue();
        invitation.OpenedAtUtc.Should().Be(Expiry.AddDays(1));
        invitation.GetStatus(Expiry.AddDays(1)).Should().Be(InvitationStatus.Expired);
    }

    [Fact]
    public void Open_ShouldFail_WhenRevoked()
    {
        // Arrange
        ProviderInvitation invitation = NewInvitation();
        invitation.Revoke(Now);

        // Act
        Result result = invitation.Open(Now.AddHours(1));

        // Assert
        result.Error.Should().Be(InvitationErrors.InvalidToken);
        invitation.OpenedAtUtc.Should().BeNull();
    }

    [Fact]
    public void Open_ShouldFail_WhenReplacedAfterItExpired()
    {
        // Arrange
        ProviderInvitation invitation = NewInvitation();
        invitation.Replace(Expiry.AddDays(1));

        // Act
        Result result = invitation.Open(Expiry.AddDays(2));

        // Assert
        result.Error.Should().Be(InvitationErrors.InvalidToken);
        invitation.OpenedAtUtc.Should().BeNull();
        invitation.GetStatus(Expiry.AddDays(2)).Should().Be(InvitationStatus.Expired);
    }

    [Fact]
    public void Revoke_ShouldSucceedOnce()
    {
        // Arrange
        ProviderInvitation invitation = NewInvitation();

        // Act
        Result first = invitation.Revoke(Now.AddHours(1));
        Result second = invitation.Revoke(Now.AddHours(2));

        // Assert
        first.IsSuccess.Should().BeTrue();
        second.Error.Should().Be(InvitationErrors.NotActive);
        invitation.RevokedAtUtc.Should().Be(Now.AddHours(1));
        invitation.GetStatus(Now.AddHours(2)).Should().Be(InvitationStatus.Revoked);
    }

    [Fact]
    public void Revoke_ShouldFail_WhenExpired()
    {
        // Arrange
        ProviderInvitation invitation = NewInvitation();

        // Act
        Result result = invitation.Revoke(Expiry);

        // Assert
        result.Error.Should().Be(InvitationErrors.NotActive);
        invitation.RevokedAtUtc.Should().BeNull();
    }

    [Fact]
    public void GetStatus_ShouldBeExpired_ExactlyFromTheExpiryTime()
    {
        // Arrange
        ProviderInvitation invitation = NewInvitation();

        // Assert
        invitation.GetStatus(Expiry.AddTicks(-1)).Should().Be(InvitationStatus.Sent);
        invitation.GetStatus(Expiry).Should().Be(InvitationStatus.Expired);
    }

    [Fact]
    public void Replace_ShouldRevokeAWorkingInvitation_AndKeepAnExpiredOneExpired()
    {
        // Arrange
        ProviderInvitation working = NewInvitation();
        ProviderInvitation expired = NewInvitation();

        // Act
        working.Replace(Now.AddDays(1));
        expired.Replace(Expiry.AddDays(1));

        // Assert: also long after both
        working.GetStatus(Expiry.AddDays(30)).Should().Be(InvitationStatus.Revoked);
        expired.RevokedAtUtc.Should().Be(Expiry.AddDays(1));
        expired.GetStatus(Expiry.AddDays(30)).Should().Be(InvitationStatus.Expired);
    }

    [Fact]
    public void Claim_ShouldWorkOnce_UntilJustBeforeTheExpiry()
    {
        // Arrange
        ProviderInvitation invitation = NewInvitation();
        DateTime lastMoment = Expiry.AddTicks(-1);

        // Act
        Result first = invitation.Claim(lastMoment);
        Result second = invitation.Claim(Expiry.AddDays(1));

        // Assert
        first.IsSuccess.Should().BeTrue();
        second.Error.Should().Be(ProviderErrors.AlreadyClaimed);
        invitation.ClaimedAtUtc.Should().Be(lastMoment);
        invitation.OpenedAtUtc.Should().Be(lastMoment);
        invitation.GetStatus(Expiry.AddDays(30)).Should().Be(InvitationStatus.Claimed);
    }

    [Fact]
    public void Claim_ShouldKeepTheEarlierOpening()
    {
        // Arrange
        ProviderInvitation invitation = NewInvitation();
        invitation.Open(Now.AddHours(1));

        // Act
        invitation.Claim(Now.AddHours(2));

        // Assert
        invitation.OpenedAtUtc.Should().Be(Now.AddHours(1));
    }

    [Fact]
    public void Claim_ShouldFail_WhenExpiredOrRevoked()
    {
        // Arrange
        ProviderInvitation expired = NewInvitation();
        ProviderInvitation revoked = NewInvitation();
        revoked.Revoke(Now);
        ProviderInvitation replacedAfterExpiry = NewInvitation();
        replacedAfterExpiry.Replace(Expiry.AddDays(1));

        // Act & Assert
        expired.Claim(Expiry).Error.Should().Be(InvitationErrors.Expired);
        revoked.Claim(Now).Error.Should().Be(InvitationErrors.InvalidToken);
        replacedAfterExpiry.Claim(Expiry.AddDays(2)).Error.Should().Be(InvitationErrors.InvalidToken);
        expired.ClaimedAtUtc.Should().BeNull();
        revoked.ClaimedAtUtc.Should().BeNull();
    }

    [Fact]
    public void Revoke_ShouldFail_AndOpenShouldWork_WhenClaimed()
    {
        // Arrange
        ProviderInvitation invitation = NewInvitation();
        invitation.Claim(Now);

        // Act & Assert
        invitation.Revoke(Now.AddHours(1)).Error.Should().Be(InvitationErrors.NotActive);
        invitation.Open(Expiry.AddDays(1)).IsSuccess.Should().BeTrue();
        invitation.RevokedAtUtc.Should().BeNull();
        invitation.OpenedAtUtc.Should().Be(Now);
    }

    private static ProviderInvitation NewInvitation() =>
        ProviderInvitation.Create(Guid.CreateVersion7(), "HASH", null, Language.Sr, Guid.CreateVersion7(), Now).Value;
}
