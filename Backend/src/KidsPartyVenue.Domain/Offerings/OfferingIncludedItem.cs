namespace KidsPartyVenue.Domain.Offerings;

/// <summary>
/// One line of what the price includes ("Torta", "2 sata animacije"). Keyed by its position, so replacing the list
/// updates the rows in place.
/// </summary>
public sealed class OfferingIncludedItem : Entity
{
    public const int TextMaxLength = 100;

    private OfferingIncludedItem()
    {
    }

    public Guid OfferingId { get; private set; }

    /// <summary>From 0, in the order the owner set.</summary>
    public int Position { get; private set; }

    public string Text { get; private set; } = string.Empty;

    // Not a Result factory: only the aggregate creates items, after Offering has checked them
    internal static OfferingIncludedItem Create(Guid offeringId, int position, string text) =>
        new()
        {
            OfferingId = offeringId,
            Position = position,
            Text = text
        };

    internal void Change(string text) => Text = text;
}
