namespace KidsPartyVenue.Application.Providers;

public sealed record VenueDetailsResponse(int MaxChildren, int? MaxAdults, int MinAge, int MaxAge);
