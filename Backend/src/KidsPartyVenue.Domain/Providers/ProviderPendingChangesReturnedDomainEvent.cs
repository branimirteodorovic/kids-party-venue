namespace KidsPartyVenue.Domain.Providers;

/// <summary>An admin returned the waiting name and description to the owner.</summary>
public sealed record ProviderPendingChangesReturnedDomainEvent(Guid ProviderId, string Comment, DateTime OccurredAtUtc) : IDomainEvent;
