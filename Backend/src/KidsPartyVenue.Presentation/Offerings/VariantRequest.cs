namespace KidsPartyVenue.Presentation.Offerings;

internal sealed class VariantRequest
{
    /// <summary>An existing variant's ID to keep it; omitted for a new one.</summary>
    public Guid? Id { get; init; }

    public string Name { get; init; } = string.Empty;

    /// <summary>Whole dinars added once to the total; may be negative.</summary>
    public decimal Surcharge { get; init; }
}
