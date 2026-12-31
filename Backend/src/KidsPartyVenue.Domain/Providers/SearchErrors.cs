namespace KidsPartyVenue.Domain.Providers;

public static class SearchErrors
{
    public static readonly Error CategoryNotOpen = Error.NotFound("Search.CategoryNotOpen", "The category is not open in this city");
    public static readonly Error UnknownDistrict = Error.Validation("Search.UnknownDistrict", "A district is not in the city");
    public static readonly Error UnknownAmenity = Error.Validation("Search.UnknownAmenity", "An amenity does not exist");
}
