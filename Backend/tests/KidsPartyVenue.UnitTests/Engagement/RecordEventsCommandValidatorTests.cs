using AwesomeAssertions;
using FluentValidation.Results;
using KidsPartyVenue.Application.Engagement.RecordEvents;
using KidsPartyVenue.Domain.Engagement;

namespace KidsPartyVenue.UnitTests.Engagement;

public sealed class RecordEventsCommandValidatorTests
{
    private static readonly EngagementEventInput View = new(EngagementEventType.ProfileView, Guid.CreateVersion7(), null);
    private static readonly EngagementEventInput Impression = new(EngagementEventType.SearchImpression, Guid.CreateVersion7(), 1);

    private readonly RecordEventsCommandValidator _validator = new();

    public static TheoryData<RecordEventsCommand> ValidCommands => new()
    {
        new RecordEventsCommand([View]),
        new RecordEventsCommand([Impression, Impression with { Position = EngagementEvent.MaxPosition }, View]),
        new RecordEventsCommand([.. Enumerable.Repeat(Impression, RecordEventsCommand.MaxEvents)])
    };

    public static TheoryData<RecordEventsCommand, string> InvalidCommands => new()
    {
        { new RecordEventsCommand([]), "Events.Count" },
        { new RecordEventsCommand([.. Enumerable.Repeat(View, RecordEventsCommand.MaxEvents + 1)]), "Events.Count" },
        { new RecordEventsCommand([View, View with { ProviderId = Guid.Empty }]), "Events[1].ProviderId" },
        { new RecordEventsCommand([View with { Type = (EngagementEventType)99 }]), "Events[0].Type" },
        { new RecordEventsCommand([View with { Position = 1 }]), "Events[0].Position" },
        { new RecordEventsCommand([Impression with { Position = null }]), "Events[0].Position" },
        { new RecordEventsCommand([Impression with { Position = 0 }]), "Events[0].Position" },
        { new RecordEventsCommand([Impression with { Position = EngagementEvent.MaxPosition + 1 }]), "Events[0].Position" }
    };

    [Theory]
    [MemberData(nameof(ValidCommands))]
    public void Validate_ShouldPass_WhenEveryEventIsValid(RecordEventsCommand command)
    {
        // Act
        ValidationResult result = _validator.Validate(command);

        // Assert
        result.Errors.Should().BeEmpty();
    }

    [Theory]
    [MemberData(nameof(InvalidCommands))]
    public void Validate_ShouldFail_WhenTheBatchOrAnEventIsInvalid(RecordEventsCommand command, string property)
    {
        // Act
        ValidationResult result = _validator.Validate(command);

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(property);
    }
}
