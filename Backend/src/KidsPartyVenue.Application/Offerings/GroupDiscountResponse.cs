namespace KidsPartyVenue.Application.Offerings;

/// <summary>A whole percentage off a per-child price from a number of children on.</summary>
public sealed record GroupDiscountResponse(int FromChildren, int Percent);
