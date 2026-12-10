namespace KidsPartyVenue.Domain.Providers;

/// <summary>Where a profile is in review. Hiding and blocking are separate (<see cref="Provider.HiddenAtUtc"/>), so it keeps this status.</summary>
public enum ProviderStatus
{
    Draft,
    PendingReview,
    ChangesRequested,
    Published
}
