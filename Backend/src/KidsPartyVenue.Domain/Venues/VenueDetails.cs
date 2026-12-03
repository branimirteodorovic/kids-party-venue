namespace KidsPartyVenue.Domain.Venues;

/// <summary>
/// How many guests a venue takes and for which ages it is meant, the facts search filters by. The answers to parents'
/// questions are <see cref="VenueAnswers"/>.
/// </summary>
public sealed record VenueDetails
{
    public const int GuestLimit = 500;
    public const int AgeLimit = 18;

    private VenueDetails(int maxChildren, int? maxAdults, int minAge, int maxAge)
    {
        MaxChildren = maxChildren;
        MaxAdults = maxAdults;
        MinAge = minAge;
        MaxAge = maxAge;
    }

    public int MaxChildren { get; }

    /// <summary>Null when the venue sets no separate limit for adults; 0 when adults don't stay.</summary>
    public int? MaxAdults { get; }

    /// <summary>In whole years, inclusive.</summary>
    public int MinAge { get; }

    /// <summary>In whole years, inclusive; 18 means no upper limit.</summary>
    public int MaxAge { get; }

    public static Result<VenueDetails> Create(int maxChildren, int? maxAdults, int minAge, int maxAge)
    {
        if (maxChildren is < 1 or > GuestLimit)
        {
            return Result.Failure<VenueDetails>(VenueDetailsErrors.InvalidMaxChildren);
        }

        if (maxAdults is < 0 or > GuestLimit)
        {
            return Result.Failure<VenueDetails>(VenueDetailsErrors.InvalidMaxAdults);
        }

        if (minAge is < 0 or > AgeLimit || maxAge is < 0 or > AgeLimit)
        {
            return Result.Failure<VenueDetails>(VenueDetailsErrors.InvalidAge);
        }

        if (minAge > maxAge)
        {
            return Result.Failure<VenueDetails>(VenueDetailsErrors.InvalidAgeRange);
        }

        return new VenueDetails(maxChildren, maxAdults, minAge, maxAge);
    }
}
