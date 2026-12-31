namespace KidsPartyVenue.Domain.Providers;

/// <summary>A photo was removed from the profile, so its files are no longer needed.</summary>
public sealed record ProviderMediaRemovedDomainEvent(Guid ProviderId, Guid MediaId, DateTime OccurredAtUtc) : IDomainEvent;
