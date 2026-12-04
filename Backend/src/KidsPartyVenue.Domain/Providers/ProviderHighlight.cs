namespace KidsPartyVenue.Domain.Providers;

/// <summary>
/// A short line on the profile, such as "Dvorište · ograđeno, 120 m²". Keyed by its position, so replacing the list
/// updates the rows in place.
/// </summary>
public sealed class ProviderHighlight : Entity
{
    public const int MaxCount = 8;
    public const int IconMaxLength = 40;
    public const int TitleMaxLength = 40;
    public const int NoteMaxLength = 80;

    private ProviderHighlight()
    {
    }

    public Guid ProviderId { get; private set; }

    /// <summary>From 0, in the order the owner set.</summary>
    public int Position { get; private set; }

    /// <summary>The name of an icon the frontend knows, such as "square-parking".</summary>
    public string Icon { get; private set; } = string.Empty;

    public string Title { get; private set; } = string.Empty;

    public string? Note { get; private set; }

    // Not a Result factory: only the aggregate creates highlights, after Provider.ChangeHighlights has checked them
    internal static ProviderHighlight Create(Guid providerId, int position, HighlightText text) =>
        new()
        {
            ProviderId = providerId,
            Position = position,
            Icon = text.Icon,
            Title = text.Title,
            Note = text.Note
        };

    internal void Change(HighlightText text)
    {
        Icon = text.Icon;
        Title = text.Title;
        Note = text.Note;
    }
}
