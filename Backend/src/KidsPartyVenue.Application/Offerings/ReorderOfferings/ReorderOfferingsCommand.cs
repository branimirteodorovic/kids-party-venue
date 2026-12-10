using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Offerings.ReorderOfferings;

/// <summary>
/// Puts the provider's active offerings in the given order. Returns every active offering's new version, because a
/// moved offering's row changes.
/// </summary>
public sealed record ReorderOfferingsCommand(Guid ProviderId, IReadOnlyList<Guid> OfferingIds)
    : ICommand<IReadOnlyList<OfferingVersionResponse>>;
