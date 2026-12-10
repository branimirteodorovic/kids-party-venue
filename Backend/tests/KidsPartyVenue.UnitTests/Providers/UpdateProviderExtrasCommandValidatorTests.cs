using AwesomeAssertions;
using FluentValidation.Results;
using KidsPartyVenue.Application.Providers.UpdateProviderExtras;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class UpdateProviderExtrasCommandValidatorTests
{
    private readonly UpdateProviderExtrasCommandValidator _validator = new();

    [Fact]
    public void Validate_ShouldPass_WhenProviderIdAndExtrasAreSet()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.CreateVersion7(), [new ExtraText(null, "Torta", "2 kg", 5000m)]));

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Fact]
    public void Validate_ShouldFail_WhenProviderIdIsEmpty()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.Empty, []));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(UpdateProviderExtrasCommand.ProviderId));
    }

    [Fact]
    public void Validate_ShouldFail_WhenExtrasAreNull()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.CreateVersion7(), null!));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(UpdateProviderExtrasCommand.Extras));
    }

    [Fact]
    public void Validate_ShouldFail_WhenAnExtraIsNull()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.CreateVersion7(), [null!]));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().StartWith(nameof(UpdateProviderExtrasCommand.Extras));
    }

    private static UpdateProviderExtrasCommand Command(Guid providerId, IReadOnlyList<ExtraText> extras) =>
        new(providerId, extras, Version: 1);
}
