using AwesomeAssertions;
using FluentValidation.Results;
using KidsPartyVenue.Application.Providers.UploadProviderMedia;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class UploadProviderMediaCommandValidatorTests
{
    private readonly UploadProviderMediaCommandValidator _validator = new();

    [Fact]
    public void Validate_ShouldPass_WhenEverythingIsSet()
    {
        // Act
        ValidationResult result = _validator.Validate(new UploadProviderMediaCommand(Guid.CreateVersion7(), Stream.Null));

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Fact]
    public void Validate_ShouldFail_WhenProviderIdIsEmpty()
    {
        // Act
        ValidationResult result = _validator.Validate(new UploadProviderMediaCommand(Guid.Empty, Stream.Null));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(UploadProviderMediaCommand.ProviderId));
    }

    [Fact]
    public void Validate_ShouldFail_WhenPhotoIsNull()
    {
        // Act
        ValidationResult result = _validator.Validate(new UploadProviderMediaCommand(Guid.CreateVersion7(), null!));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(UploadProviderMediaCommand.Photo));
    }
}
