namespace KidsPartyVenue.Domain.Offerings;

/// <summary>A flat price covers this many children; each one more costs the given price ("up to 15, each one more +800 din").</summary>
public sealed record ExtraChildPrice(int IncludedChildren, decimal PricePerChild);
