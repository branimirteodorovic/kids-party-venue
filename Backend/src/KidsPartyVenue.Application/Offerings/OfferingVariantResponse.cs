namespace KidsPartyVenue.Application.Offerings;

/// <summary>A variant with its surcharge, added once to the total; it may be negative.</summary>
public sealed record OfferingVariantResponse(Guid Id, string Name, decimal Surcharge);
