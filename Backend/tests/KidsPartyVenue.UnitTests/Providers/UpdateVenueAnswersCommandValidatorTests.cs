using AwesomeAssertions;
using FluentValidation.Results;
using KidsPartyVenue.Application.Providers.UpdateVenueAnswers;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class UpdateVenueAnswersCommandValidatorTests
{
    private readonly UpdateVenueAnswersCommandValidator _validator = new();

    [Fact]
    public void Validate_ShouldPass_WhenProviderIdAndQuestionsAreSet()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.CreateVersion7(), [new QuestionAndAnswer("Pitanje?", "Da.")]));

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Fact]
    public void Validate_ShouldFail_WhenProviderIdIsEmpty()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.Empty, []));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(UpdateVenueAnswersCommand.ProviderId));
    }

    [Fact]
    public void Validate_ShouldFail_WhenQuestionsAreNull()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.CreateVersion7(), null!));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(UpdateVenueAnswersCommand.Questions));
    }

    [Fact]
    public void Validate_ShouldFail_WhenAQuestionIsNull()
    {
        // Act
        ValidationResult result = _validator.Validate(Command(Guid.CreateVersion7(), [null!]));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().StartWith(nameof(UpdateVenueAnswersCommand.Questions));
    }

    private static UpdateVenueAnswersCommand Command(Guid providerId, IReadOnlyList<QuestionAndAnswer> questions) =>
        new(providerId, null, null, null, null, null, null, null, null, null, questions, Version: 1);
}
