namespace KidsPartyVenue.Presentation.Offerings;

internal sealed class OptionRequest
{
    /// <summary>An existing option's ID to keep it; omitted for a new one.</summary>
    public Guid? Id { get; init; }

    public string Name { get; init; } = string.Empty;
}
