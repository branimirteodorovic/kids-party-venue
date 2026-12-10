using AwesomeAssertions;
using FluentValidation;
using FluentValidation.Results;
using KidsPartyVenue.Application.Providers.ApproveProvider;
using KidsPartyVenue.Application.Providers.BlockProvider;
using KidsPartyVenue.Application.Providers.HideProvider;
using KidsPartyVenue.Application.Providers.RequestProviderChanges;
using KidsPartyVenue.Application.Providers.RestoreProvider;
using KidsPartyVenue.Application.Providers.SubmitProviderForReview;

namespace KidsPartyVenue.UnitTests.Providers;

/// <summary>The review, hide, block and restore commands only check the provider ID; notes and reasons are checked by the domain.</summary>
public sealed class ReviewCommandValidatorTests
{
    public static TheoryData<string> Commands => ["submit", "approve", "request-changes", "hide", "block", "restore"];

    [Theory]
    [MemberData(nameof(Commands))]
    public void Validate_ShouldPass_WhenProviderIdIsSet(string command)
    {
        // Act
        ValidationResult result = Validate(command, Guid.CreateVersion7());

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Theory]
    [MemberData(nameof(Commands))]
    public void Validate_ShouldFail_WhenProviderIdIsEmpty(string command)
    {
        // Act
        ValidationResult result = Validate(command, Guid.Empty);

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be("ProviderId");
    }

    [Fact]
    public void Validate_ShouldPass_WhenNotesAndReasonAreBlank()
    {
        // Act
        ValidationResult notes = new RequestProviderChangesCommandValidator().Validate(
            new RequestProviderChangesCommand(Guid.CreateVersion7(), "", 1));
        ValidationResult hide = new HideProviderCommandValidator().Validate(
            new HideProviderCommand(Guid.CreateVersion7(), "", 1));
        ValidationResult block = new BlockProviderCommandValidator().Validate(
            new BlockProviderCommand(Guid.CreateVersion7(), "", 1));

        // Assert: the domain returns Providers.ReviewNotesRequired and Providers.HideReasonRequired instead
        notes.IsValid.Should().BeTrue();
        hide.IsValid.Should().BeTrue();
        block.IsValid.Should().BeTrue();
    }

    private static ValidationResult Validate(string command, Guid providerId) =>
        command switch
        {
            "submit" => Run(new SubmitProviderForReviewCommandValidator(), new SubmitProviderForReviewCommand(providerId, 1)),
            "approve" => Run(new ApproveProviderCommandValidator(), new ApproveProviderCommand(providerId, 1)),
            "request-changes" => Run(new RequestProviderChangesCommandValidator(), new RequestProviderChangesCommand(providerId, "Dodajte opis", 1)),
            "hide" => Run(new HideProviderCommandValidator(), new HideProviderCommand(providerId, "Provera", 1)),
            "block" => Run(new BlockProviderCommandValidator(), new BlockProviderCommand(providerId, "Prevara", 1)),
            "restore" => Run(new RestoreProviderCommandValidator(), new RestoreProviderCommand(providerId, 1)),
            _ => throw new ArgumentOutOfRangeException(nameof(command))
        };

    private static ValidationResult Run<T>(AbstractValidator<T> validator, T instance) => validator.Validate(instance);
}
