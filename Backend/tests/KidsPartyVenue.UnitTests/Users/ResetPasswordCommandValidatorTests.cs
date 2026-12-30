using AwesomeAssertions;
using FluentValidation.Results;
using KidsPartyVenue.Application.Users.ResetPassword;

namespace KidsPartyVenue.UnitTests.Users;

public sealed class ResetPasswordCommandValidatorTests
{
    private readonly ResetPasswordCommandValidator _validator = new();
    private readonly ResetPasswordCommand _command = new(Guid.CreateVersion7(), "token", "password1");

    [Fact]
    public void Validate_ShouldPass_WhenCommandIsComplete()
    {
        // Act
        ValidationResult result = _validator.Validate(_command);

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Fact]
    public void Validate_ShouldFail_WhenUserIdIsEmpty()
    {
        // Act
        ValidationResult result = _validator.Validate(_command with { UserId = Guid.Empty });

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(ResetPasswordCommand.UserId));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(2001)]
    public void Validate_ShouldFail_WhenTokenIsEmptyOrTooLong(int length)
    {
        // Act
        ValidationResult result = _validator.Validate(_command with { Token = new string('a', length) });

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(ResetPasswordCommand.Token));
    }

    [Fact]
    public void Validate_ShouldFail_WhenPasswordIsTooShort()
    {
        // Act
        ValidationResult result = _validator.Validate(_command with { Password = "passwo1" });

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(ResetPasswordCommand.Password));
    }
}
