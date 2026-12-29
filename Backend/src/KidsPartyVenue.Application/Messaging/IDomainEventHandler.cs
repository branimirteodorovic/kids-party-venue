using KidsPartyVenue.Domain;

namespace KidsPartyVenue.Application.Messaging;

/// <summary>
/// Reacts to a domain event after its change was committed. An exception means "try again later"; a handler with nothing
/// to do just returns. The same event can arrive more than once, and events can arrive out of order.
/// </summary>
public interface IDomainEventHandler<in TEvent>
    where TEvent : IDomainEvent
{
    Task Handle(TEvent domainEvent, CancellationToken cancellationToken);
}
