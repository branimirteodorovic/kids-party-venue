namespace KidsPartyVenue.Domain.Providers;

/// <summary>An admin lifted a hide or a block.</summary>
public sealed record ProviderRestoredDomainEvent(Guid ProviderId, bool WasBlocked, DateTime OccurredAtUtc) : IDomainEvent;
