using KidsPartyVenue.Domain;

namespace KidsPartyVenue.Application.Messaging;

/// <summary>
/// Reacts to a domain event after its change was committed. An exception means "try again later"; a handler with nothing
/// to do just returns. It runs in a transaction that also records its success, so it must not open its own, and a retry skips
/// it once it succeeded. Effects outside the database, such as an email, can still repeat after a crash. Events can arrive
/// out of order.
/// </summary>
public interface IDomainEventHandler<in TEvent>
    where TEvent : IDomainEvent
{
    Task Handle(TEvent domainEvent, CancellationToken cancellationToken);
}
