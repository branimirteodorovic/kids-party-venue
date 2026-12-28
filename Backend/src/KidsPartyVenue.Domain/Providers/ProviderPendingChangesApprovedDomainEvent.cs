namespace KidsPartyVenue.Domain.Providers;

/// <summary>An admin put the owner's waiting name and description live.</summary>
public sealed record ProviderPendingChangesApprovedDomainEvent(Guid ProviderId, DateTime OccurredAtUtc) : IDomainEvent;
