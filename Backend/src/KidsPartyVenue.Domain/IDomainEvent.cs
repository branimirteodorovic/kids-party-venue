namespace KidsPartyVenue.Domain;

/// <summary>
/// Something that happened to an entity, for work done after the change is saved. An event carries simple values only,
/// so it can be stored as JSON.
/// </summary>
public interface IDomainEvent
{
    DateTime OccurredAtUtc { get; }
}
