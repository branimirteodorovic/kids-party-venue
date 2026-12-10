namespace KidsPartyVenue.Application.Offerings;

/// <summary>An offering's ID and its new row version after a write, which the editor sends with its next change.</summary>
public sealed record OfferingVersionResponse(Guid Id, uint Version);
