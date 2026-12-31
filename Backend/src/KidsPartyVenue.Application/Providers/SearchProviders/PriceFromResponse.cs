using KidsPartyVenue.Domain.Offerings;

namespace KidsPartyVenue.Application.Providers.SearchProviders;

/// <summary>An offering's listed weekday price, per child or for the whole party.</summary>
public sealed record PriceFromResponse(PricingModel PricingModel, decimal Price, int DurationMinutes);
