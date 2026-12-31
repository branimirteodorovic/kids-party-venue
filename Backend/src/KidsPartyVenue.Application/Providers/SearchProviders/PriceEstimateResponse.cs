namespace KidsPartyVenue.Application.Providers.SearchProviders;

/// <summary>What the cheapest fitting offering costs for the searched number of children, on a weekday and without extras.</summary>
public sealed record PriceEstimateResponse(Guid OfferingId, decimal Total);
