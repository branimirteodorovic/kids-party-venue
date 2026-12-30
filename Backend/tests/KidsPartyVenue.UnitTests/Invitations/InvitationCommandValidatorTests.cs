using AwesomeAssertions;
using KidsPartyVenue.Application.Invitations.InviteProviderOwner;
using KidsPartyVenue.Application.Invitations.OpenInvitation;
using KidsPartyVenue.Application.Invitations.RevokeInvitation;
using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.UnitTests.Invitations;

public sealed class InvitationCommandValidatorTests
{
    private static readonly Guid Id = Guid.CreateVersion7();

    [Theory]
    [InlineData(null)]
    [InlineData("ana@example.test")]
    public void Invite_ShouldPass_WithOrWithoutAnEmail(string? email)
    {
        // Act & Assert
        new InviteProviderOwnerCommandValidator().Validate(new InviteProviderOwnerCommand(Id, email, Language.Sr))
            .IsValid.Should().BeTrue();
    }

    [Theory]
    [InlineData("")]
    [InlineData("ana")]
    public void Invite_ShouldFail_WhenEmailIsInvalid(string email)
    {
        // Act & Assert
        new InviteProviderOwnerCommandValidator().Validate(new InviteProviderOwnerCommand(Id, email, Language.Sr))
            .Errors.Should().NotBeEmpty().And.OnlyContain(e => e.PropertyName == nameof(InviteProviderOwnerCommand.Email));
    }

    [Fact]
    public void Invite_ShouldFail_WhenEmailIsTooLong_OrLanguageOrProviderIsMissing()
    {
        // Act
        List<string> properties = new InviteProviderOwnerCommandValidator()
            .Validate(new InviteProviderOwnerCommand(Guid.Empty, $"{new string('a', 250)}@example.test", (Language)99))
            .Errors.Select(e => e.PropertyName).ToList();

        // Assert
        properties.Should().BeEquivalentTo(
            nameof(InviteProviderOwnerCommand.ProviderId),
            nameof(InviteProviderOwnerCommand.Email),
            nameof(InviteProviderOwnerCommand.Language));
    }

    [Fact]
    public void Revoke_ShouldNeedBothIds()
    {
        // Arrange
        var validator = new RevokeInvitationCommandValidator();

        // Act & Assert
        validator.Validate(new RevokeInvitationCommand(Id, Id)).IsValid.Should().BeTrue();
        validator.Validate(new RevokeInvitationCommand(Guid.Empty, Guid.Empty)).Errors.Should().HaveCount(2);
    }

    [Fact]
    public void Open_ShouldNeedAToken()
    {
        // Arrange
        var validator = new OpenInvitationCommandValidator();

        // Act & Assert
        validator.Validate(new OpenInvitationCommand("token")).IsValid.Should().BeTrue();
        validator.Validate(new OpenInvitationCommand(" ")).IsValid.Should().BeFalse();
    }
}
