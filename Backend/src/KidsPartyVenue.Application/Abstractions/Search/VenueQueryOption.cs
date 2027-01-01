namespace KidsPartyVenue.Application.Abstractions.Search;

/// <summary>A district or an amenity a parser can choose.</summary>
public sealed record VenueQueryOption(string Slug, string Name);
