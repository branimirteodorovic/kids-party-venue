namespace KidsPartyVenue.Domain.Providers;

/// <summary>An admin sent a profile waiting for review back to its owner.</summary>
public sealed record ProviderChangesRequestedDomainEvent(Guid ProviderId, string Notes, DateTime OccurredAtUtc) : IDomainEvent;
