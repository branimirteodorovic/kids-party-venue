using System.Text.RegularExpressions;

namespace KidsPartyVenue.Presentation.Bots;

/// <summary>
/// Tells bots that name themselves from browsers. Short on purpose: most bots never run the script that calls the
/// endpoints using it, and one that pretends to be a browser can't be told apart here.
/// </summary>
internal static partial class BotUserAgent
{
    public static bool IsBot(string? userAgent) =>
        string.IsNullOrWhiteSpace(userAgent) || !Browser().IsMatch(userAgent) || Bot().IsMatch(userAgent);

    // Every browser starts like this; scripts and link previews mostly don't (curl/8.5, python-requests/2.32, WhatsApp/2.24)
    [GeneratedRegex("^(Mozilla|Opera)/", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex Browser();

    // Cubot is a phone brand
    [GeneratedRegex(
        "(?<!cu)bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|meta-external|google-|googleother|chatgpt-user|claude-user|perplexity-user",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex Bot();
}
