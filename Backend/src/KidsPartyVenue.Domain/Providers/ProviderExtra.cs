namespace KidsPartyVenue.Domain.Providers;

/// <summary>
/// A paid add-on a parent can tick next to any offering ("Torta iz naše poslastičarnice", 2 kg, 5.000 din). It keeps
/// its ID across edits, because an inquiry line (5.3) and an offer (P2.15) name it.
/// </summary>
public sealed class ProviderExtra : Entity
{
    public const int MaxCount = 10;
    public const int NameMaxLength = 80;
    public const int NoteMaxLength = 30;
    public const decimal MaxPrice = 100_000m;

    private ProviderExtra()
    {
    }

    public Guid Id { get; private set; }

    public Guid ProviderId { get; private set; }

    /// <summary>From 0, in the order the owner set.</summary>
    public int Position { get; private set; }

    public string Name { get; private set; } = string.Empty;

    /// <summary>A short qualifier such as "2 kg" or "1 sat"; it doesn't change the price.</summary>
    public string? Note { get; private set; }

    /// <summary>Whole dinars, added once to the total.</summary>
    public decimal Price { get; private set; }

    // Not a Result factory: only the aggregate creates extras, after Provider.ChangeExtras has checked them
    internal static ProviderExtra Create(Guid providerId, int position, ExtraText text) =>
        new()
        {
            Id = Guid.CreateVersion7(),
            ProviderId = providerId,
            Position = position,
            Name = text.Name,
            Note = text.Note,
            Price = text.Price
        };

    internal void Change(int position, ExtraText text)
    {
        Position = position;
        Name = text.Name;
        Note = text.Note;
        Price = text.Price;
    }
}
