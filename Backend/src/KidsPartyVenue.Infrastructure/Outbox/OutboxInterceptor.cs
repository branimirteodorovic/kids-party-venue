using KidsPartyVenue.Domain;
using KidsPartyVenue.Infrastructure.Database;
using Microsoft.EntityFrameworkCore;

namespace KidsPartyVenue.Infrastructure.Outbox;

/// <summary>
/// Adds an <see cref="OutboxMessage"/> for every domain event on the entities the context tracks. The events are cleared
/// only once the save succeeds, so a retry after a failed save stores them again.
/// </summary>
internal sealed class OutboxInterceptor : SaveRowsInterceptor<OutboxMessage>
{
    // Kept from the start of the save, because a deleted entity is no longer tracked at its end
    private List<Entity> _raisedBy = [];

    protected override IReadOnlyList<OutboxMessage> CreateRows(DbContext context)
    {
        _raisedBy = context.ChangeTracker.Entries<Entity>()
            .Select(entry => entry.Entity)
            .Where(entity => entity.DomainEvents.Count > 0)
            .ToList();

        return _raisedBy
            .SelectMany(entity => entity.DomainEvents)
            .Select(domainEvent => new OutboxMessage
            {
                Id = Guid.CreateVersion7(),
                Type = DomainEventSerializer.GetTypeName(domainEvent),
                Content = DomainEventSerializer.Serialize(domainEvent),
                OccurredAtUtc = domainEvent.OccurredAtUtc
            })
            .ToList();
    }

    protected override void OnSaved()
    {
        foreach (Entity entity in _raisedBy)
        {
            entity.ClearDomainEvents();
        }

        _raisedBy = [];
    }
}
