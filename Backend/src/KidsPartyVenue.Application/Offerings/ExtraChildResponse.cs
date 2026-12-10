namespace KidsPartyVenue.Application.Offerings;

/// <summary>A flat price covers this many children; each one more costs the given price.</summary>
public sealed record ExtraChildResponse(int IncludedChildren, decimal PricePerChild);
