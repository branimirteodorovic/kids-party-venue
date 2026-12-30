namespace KidsPartyVenue.Domain.Notifications;

/// <summary>A notification was stored and waits to be sent.</summary>
public sealed record NotificationCreatedDomainEvent(Guid NotificationId, DateTime OccurredAtUtc) : IDomainEvent;
