namespace KidsPartyVenue.Domain.Offerings;

/// <summary>
/// The same offering with a difference ("with drinks for the adults, +5.000 din"). The surcharge is added once to the
/// total and may be negative. It keeps its ID across edits, because an inquiry line (5.3) names it.
/// </summary>
public sealed class OfferingVariant : Entity
{
    public const int MaxCount = 5;
    public const int NameMaxLength = 80;

    private OfferingVariant()
    {
    }

    public Guid Id { get; private set; }

    public Guid OfferingId { get; private set; }

    /// <summary>From 0, in the order the owner set.</summary>
    public int Position { get; private set; }

    public string Name { get; private set; } = string.Empty;

    public decimal Surcharge { get; private set; }

    // Not a Result factory: only the aggregate creates variants, after Offering has checked them
    internal static OfferingVariant Create(Guid offeringId, int position, string name, decimal surcharge) =>
        new()
        {
            Id = Guid.CreateVersion7(),
            OfferingId = offeringId,
            Position = position,
            Name = name,
            Surcharge = surcharge
        };

    internal void Change(int position, string name, decimal surcharge)
    {
        Position = position;
        Name = name;
        Surcharge = surcharge;
    }
}
