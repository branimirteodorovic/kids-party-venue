namespace KidsPartyVenue.Domain.Offerings;

/// <summary>A whole percentage off a per-child price from a number of children on ("−10% from 30 children").</summary>
public sealed record GroupDiscount(int FromChildren, int Percent);
