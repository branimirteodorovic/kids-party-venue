namespace KidsPartyVenue.Domain.Offerings;

/// <summary>
/// How an offering's price is counted. Stored as a string, so the models of later categories (per person, kg, piece,
/// hour) are additive.
/// </summary>
public enum PricingModel
{
    /// <summary>The price is for each child, with the minimum number of children always paid.</summary>
    PerChild,

    /// <summary>One price for the whole party, optionally covering a number of children with a price for each one more.</summary>
    Flat
}
