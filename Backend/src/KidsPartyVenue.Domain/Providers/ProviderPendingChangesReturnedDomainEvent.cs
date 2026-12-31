namespace KidsPartyVenue.Domain.Providers;

/// <summary>An admin returned the waiting name, description and photos to the owner.</summary>
public sealed record ProviderPendingChangesReturnedDomainEvent(Guid ProviderId, string Comment, DateTime OccurredAtUtc) : IDomainEvent;
