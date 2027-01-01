using FluentValidation;
using KidsPartyVenue.Domain.Engagement;

namespace KidsPartyVenue.Application.Engagement.RecordEvents;

internal sealed class RecordEventsCommandValidator : AbstractValidator<RecordEventsCommand>
{
    public RecordEventsCommandValidator()
    {
        RuleFor(c => c.Events.Count).InclusiveBetween(1, RecordEventsCommand.MaxEvents);

        // A batch that is too long is rejected without looking at each event
        When(c => c.Events.Count <= RecordEventsCommand.MaxEvents, () =>
            RuleForEach(c => c.Events).ChildRules(item =>
            {
                item.RuleFor(e => e.Type).IsInEnum();
                item.RuleFor(e => e.ProviderId).NotEmpty();
                item.When(e => e.Type == EngagementEventType.SearchImpression, () =>
                        item.RuleFor(e => e.Position).NotNull().InclusiveBetween(1, EngagementEvent.MaxPosition))
                    .Otherwise(() => item.RuleFor(e => e.Position).Null());
            }));
    }
}
