namespace KidsPartyVenue.Domain.Offerings;

/// <summary>
/// One of the choices a parent picks from, such as an activity ("Diskoteka", "Facepainting"). It keeps its ID across
/// edits, because an inquiry line (5.3) names it.
/// </summary>
public sealed class OfferingOption : Entity
{
    public const int MaxCount = 10;
    public const int NameMaxLength = 60;

    private OfferingOption()
    {
    }

    public Guid Id { get; private set; }

    public Guid OfferingId { get; private set; }

    /// <summary>From 0, in the order the owner set.</summary>
    public int Position { get; private set; }

    public string Name { get; private set; } = string.Empty;

    // Not a Result factory: only the aggregate creates options, after Offering has checked them
    internal static OfferingOption Create(Guid offeringId, int position, string name) =>
        new()
        {
            Id = Guid.CreateVersion7(),
            OfferingId = offeringId,
            Position = position,
            Name = name
        };

    internal void Change(int position, string name)
    {
        Position = position;
        Name = name;
    }
}
