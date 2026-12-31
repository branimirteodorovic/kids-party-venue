using AwesomeAssertions;
using FluentValidation.Results;
using KidsPartyVenue.Application.Providers.UpdateProviderMedia;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class UpdateProviderMediaCommandValidatorTests
{
    private readonly UpdateProviderMediaCommandValidator _validator = new();

    [Fact]
    public void Validate_ShouldPass_WhenProviderIdAndMediaAreSet()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.CreateVersion7(), [new MediaCaption(Guid.CreateVersion7(), "Sala")]));

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Fact]
    public void Validate_ShouldFail_WhenProviderIdIsEmpty()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.Empty, []));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(UpdateProviderMediaCommand.ProviderId));
    }

    [Fact]
    public void Validate_ShouldFail_WhenMediaAreNull()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.CreateVersion7(), null!));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(UpdateProviderMediaCommand.Media));
    }

    [Fact]
    public void Validate_ShouldFail_WhenAPhotoIsNull()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.CreateVersion7(), [null!]));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().StartWith(nameof(UpdateProviderMediaCommand.Media));
    }

    private static UpdateProviderMediaCommand Command(Guid providerId, IReadOnlyList<MediaCaption> media) =>
        new(providerId, media, Version: 1);
}
