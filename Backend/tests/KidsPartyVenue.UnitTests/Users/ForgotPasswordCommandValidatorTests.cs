using AwesomeAssertions;
using FluentValidation.Results;
using KidsPartyVenue.Application.Users.ForgotPassword;

namespace KidsPartyVenue.UnitTests.Users;

public sealed class ForgotPasswordCommandValidatorTests
{
    private readonly ForgotPasswordCommandValidator _validator = new();

    [Fact]
    public void Validate_ShouldPass_WhenEmailIsValid()
    {
        // Act
        ValidationResult result = _validator.Validate(new ForgotPasswordCommand("ana@example.test"));

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Theory]
    [InlineData("")]
    [InlineData("ana")]
    public void Validate_ShouldFail_WhenEmailIsInvalid(string email)
    {
        // Act
        ValidationResult result = _validator.Validate(new ForgotPasswordCommand(email));

        // Assert
        result.Errors.Should().NotBeEmpty().And.OnlyContain(e => e.PropertyName == nameof(ForgotPasswordCommand.Email));
    }

    [Fact]
    public void Validate_ShouldFail_WhenEmailIsTooLong()
    {
        // Act
        ValidationResult result = _validator.Validate(new ForgotPasswordCommand($"{new string('a', 250)}@example.test"));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(ForgotPasswordCommand.Email));
    }
}
