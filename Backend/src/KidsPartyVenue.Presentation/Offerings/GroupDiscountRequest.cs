namespace KidsPartyVenue.Presentation.Offerings;

internal sealed class GroupDiscountRequest
{
    public int FromChildren { get; init; }

    /// <summary>A whole percent off.</summary>
    public int Percent { get; init; }
}
