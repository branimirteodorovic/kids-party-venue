using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Offerings;

namespace KidsPartyVenue.Application.Offerings.UpdateOffering;

/// <summary>Replaces every field of an active offering.</summary>
public sealed record UpdateOfferingCommand(
    Guid ProviderId,
    Guid OfferingId,
    OfferingTerms Terms,
    uint Version) : ICommand<OfferingVersionResponse>;
