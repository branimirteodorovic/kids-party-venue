namespace KidsPartyVenue.Application.Notifications;

/// <summary>
/// What a notification says in one language, as plain text. <see cref="EmailLayout"/> adds the greeting, the link and the footer.
/// </summary>
/// <param name="Quote">Text an admin wrote, shown as written between the two groups of paragraphs.</param>
internal sealed record NotificationText(
    string Subject,
    IReadOnlyList<string> Paragraphs,
    string? Quote = null,
    IReadOnlyList<string>? ParagraphsAfterQuote = null);
