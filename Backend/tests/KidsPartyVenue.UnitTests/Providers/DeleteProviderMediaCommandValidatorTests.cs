using AwesomeAssertions;
using FluentValidation.Results;
using KidsPartyVenue.Application.Providers.DeleteProviderMedia;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class DeleteProviderMediaCommandValidatorTests
{
    private readonly DeleteProviderMediaCommandValidator _validator = new();

    [Fact]
    public void Validate_ShouldPass_WhenEverythingIsSet()
    {
        // Act
        ValidationResult result = _validator.Validate(new DeleteProviderMediaCommand(Guid.CreateVersion7(), Guid.CreateVersion7()));

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Fact]
    public void Validate_ShouldFail_WhenProviderIdIsEmpty()
    {
        // Act
        ValidationResult result = _validator.Validate(new DeleteProviderMediaCommand(Guid.Empty, Guid.CreateVersion7()));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(DeleteProviderMediaCommand.ProviderId));
    }

    [Fact]
    public void Validate_ShouldFail_WhenMediaIdIsEmpty()
    {
        // Act
        ValidationResult result = _validator.Validate(new DeleteProviderMediaCommand(Guid.CreateVersion7(), Guid.Empty));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(DeleteProviderMediaCommand.MediaId));
    }
}
