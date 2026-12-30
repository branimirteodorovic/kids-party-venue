using AwesomeAssertions;
using FluentValidation.Results;
using KidsPartyVenue.Application.Users.ConfirmEmail;

namespace KidsPartyVenue.UnitTests.Users;

public sealed class ConfirmEmailCommandValidatorTests
{
    private readonly ConfirmEmailCommandValidator _validator = new();

    [Fact]
    public void Validate_ShouldPass_WhenCommandIsComplete()
    {
        // Act
        ValidationResult result = _validator.Validate(new ConfirmEmailCommand(Guid.CreateVersion7(), "token"));

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Fact]
    public void Validate_ShouldFail_WhenUserIdIsEmpty()
    {
        // Act
        ValidationResult result = _validator.Validate(new ConfirmEmailCommand(Guid.Empty, "token"));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(ConfirmEmailCommand.UserId));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(2001)]
    public void Validate_ShouldFail_WhenTokenIsEmptyOrTooLong(int length)
    {
        // Act
        ValidationResult result = _validator.Validate(new ConfirmEmailCommand(Guid.CreateVersion7(), new string('a', length)));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(ConfirmEmailCommand.Token));
    }
}
