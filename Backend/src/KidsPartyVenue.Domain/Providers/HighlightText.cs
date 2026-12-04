namespace KidsPartyVenue.Domain.Providers;

/// <summary>A highlight as sent; <see cref="Provider.ChangeHighlights"/> checks it.</summary>
public sealed record HighlightText(string Icon, string Title, string? Note);
