namespace KidsPartyVenue.Domain.Providers;

/// <summary>An admin published a profile that was waiting for review.</summary>
public sealed record ProviderApprovedDomainEvent(Guid ProviderId, DateTime OccurredAtUtc) : IDomainEvent;
