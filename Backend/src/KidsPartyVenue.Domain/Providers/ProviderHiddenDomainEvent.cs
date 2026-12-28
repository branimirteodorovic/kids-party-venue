namespace KidsPartyVenue.Domain.Providers;

/// <summary>An admin hid a published profile.</summary>
public sealed record ProviderHiddenDomainEvent(Guid ProviderId, string Reason, DateTime OccurredAtUtc) : IDomainEvent;
