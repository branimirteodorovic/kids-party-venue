using AwesomeAssertions;
using FluentValidation.Results;
using KidsPartyVenue.Application.Providers.UpdateProviderHighlights;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class UpdateProviderHighlightsCommandValidatorTests
{
    private readonly UpdateProviderHighlightsCommandValidator _validator = new();

    [Fact]
    public void Validate_ShouldPass_WhenProviderIdAndHighlightsAreSet()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.CreateVersion7(), [new HighlightText("trees", "Dvorište", null)]));

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Fact]
    public void Validate_ShouldFail_WhenProviderIdIsEmpty()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.Empty, []));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(UpdateProviderHighlightsCommand.ProviderId));
    }

    [Fact]
    public void Validate_ShouldFail_WhenHighlightsAreNull()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.CreateVersion7(), null!));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(UpdateProviderHighlightsCommand.Highlights));
    }

    [Fact]
    public void Validate_ShouldFail_WhenAHighlightIsNull()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.CreateVersion7(), [null!]));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().StartWith(nameof(UpdateProviderHighlightsCommand.Highlights));
    }

    private static UpdateProviderHighlightsCommand Command(Guid providerId, IReadOnlyList<HighlightText> highlights) =>
        new(providerId, highlights, Version: 1);
}
