namespace KidsPartyVenue.Domain.Providers;

/// <summary>An admin blocked a profile, whether or not it was already hidden.</summary>
public sealed record ProviderBlockedDomainEvent(Guid ProviderId, string Reason, DateTime OccurredAtUtc) : IDomainEvent;
