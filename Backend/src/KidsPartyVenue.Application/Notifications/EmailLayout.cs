using System.Net;
using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Notifications;

/// <summary>Writes a text as a plain-text and an HTML email with the same content.</summary>
internal static class EmailLayout
{
    private const string SiteName = "Slavljenik.rs";

    public static EmailContent Create(Language language, NotificationText text, string profileUrl, string supportAddress)
    {
        Phrases phrases = GetPhrases(language, supportAddress);

        return new EmailContent(
            CreatePlainText(text, phrases, profileUrl),
            CreateHtml(language, text, phrases, profileUrl));
    }

    private static string CreatePlainText(NotificationText text, Phrases phrases, string profileUrl)
    {
        List<string> blocks = [phrases.Greeting, .. text.Paragraphs];
        if (text.Quote is not null)
        {
            blocks.Add(string.Join('\n', SplitLines(text.Quote).Select(line => $"> {line}")));
        }

        blocks.AddRange(text.ParagraphsAfterQuote ?? []);
        blocks.Add($"{phrases.OpenProfile}: {profileUrl}");
        blocks.Add(phrases.Contact);
        blocks.Add(SiteName);

        return string.Join("\n\n", blocks);
    }

    // Mail programs ignore style sheets, web fonts and most of modern CSS, so the layout is a table with inline styles.
    // The colors are those of the site.
    private static string CreateHtml(Language language, NotificationText text, Phrases phrases, string profileUrl)
    {
        List<string> blocks = [Paragraph(phrases.Greeting), .. text.Paragraphs.Select(Paragraph)];
        if (text.Quote is not null)
        {
            string quote = string.Join("<br>", SplitLines(text.Quote).Select(Encode));
            blocks.Add($"""<blockquote style="margin:0 0 16px;padding:12px 16px;background:#faf6f1;border-left:4px solid #5b3cc4;">{quote}</blockquote>""");
        }

        blocks.AddRange((text.ParagraphsAfterQuote ?? []).Select(Paragraph));

        return $"""
            <!DOCTYPE html>
            <html lang="{GetHtmlLanguage(language)}">
            <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <title>{Encode(text.Subject)}</title>
            </head>
            <body style="margin:0;padding:0;background:#fffcf8;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fffcf8;">
            <tr><td align="center" style="padding:24px 16px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #e4ddd4;border-radius:16px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1f1b18;text-align:left;">
            <tr><td style="padding:24px 24px 0;font-size:20px;font-weight:bold;color:#5b3cc4;">{SiteName}</td></tr>
            <tr><td style="padding:24px 24px 8px;overflow-wrap:anywhere;">
            {string.Join('\n', blocks)}
            <p style="margin:24px 0;"><a href="{Encode(profileUrl)}" style="display:inline-block;padding:12px 24px;background:#5b3cc4;border-radius:12px;color:#ffffff;font-weight:bold;text-decoration:none;">{Encode(phrases.OpenProfile)}</a></p>
            </td></tr>
            <tr><td style="padding:16px 24px 24px;border-top:1px solid #e4ddd4;font-size:14px;color:#635b53;">{Encode(phrases.Contact)}</td></tr>
            </table>
            </td></tr>
            </table>
            </body>
            </html>
            """;
    }

    private static string Paragraph(string text) => $"""<p style="margin:0 0 16px;">{Encode(text)}</p>""";

    // Names and admin comments are typed by people, so nothing goes into the HTML without this
    private static string Encode(string text) => WebUtility.HtmlEncode(text);

    private static string[] SplitLines(string text) => text.ReplaceLineEndings("\n").Split('\n');

    private static string GetHtmlLanguage(Language language) => language == Language.Sr ? "sr-Latn" : language.ToCode();

    private static Phrases GetPhrases(Language language, string supportAddress) =>
        language switch
        {
            Language.Sr => new Phrases(
                "Zdravo,",
                "Otvorite profil",
                $"Imate pitanje? Odgovorite na ovaj imejl ili pišite na {supportAddress}."),
            Language.En => new Phrases(
                "Hello,",
                "Open your profile",
                $"Any questions? Reply to this email or write to {supportAddress}."),
            Language.Ru => new Phrases(
                "Здравствуйте!",
                "Открыть профиль",
                $"Есть вопросы? Ответьте на это письмо или напишите на {supportAddress}."),
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };

    private sealed record Phrases(string Greeting, string OpenProfile, string Contact);
}
