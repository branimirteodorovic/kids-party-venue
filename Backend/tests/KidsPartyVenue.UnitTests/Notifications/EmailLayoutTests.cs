using System.Net;
using AwesomeAssertions;
using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.UnitTests.Notifications;

public sealed class EmailLayoutTests
{
    private const string Url = "https://example.test/panel/profil";
    private const string Support = "podrska@example.test";

    [Fact]
    public void Create_ShouldWritePlainText()
    {
        // Arrange
        var text = new NotificationText("Naslov", ["prvi pasus.", "Drugi pasus."], "Red 1\r\nRed 2", ["Treći pasus."]);

        // Act
        EmailContent content = EmailLayout.Create(Language.Sr, text, Url, Support);

        // Assert
        content.Body.Should().Be(string.Join(
            "\n\n",
            "Zdravo,",
            "prvi pasus.",
            "Drugi pasus.",
            "> Red 1\n> Red 2",
            "Treći pasus.",
            $"Otvorite profil: {Url}",
            $"Imate pitanje? Odgovorite na ovaj imejl ili pišite na {Support}.",
            "Slavljenik.rs"));
    }

    [Theory]
    [InlineData(Language.Sr, "sr-Latn")]
    [InlineData(Language.En, "en")]
    [InlineData(Language.Ru, "ru")]
    public void Create_ShouldHaveTheSameContentInHtml(Language language, string htmlLanguage)
    {
        // Arrange
        var text = new NotificationText("Naslov", ["Prvi „pasus“."], "Citat", ["Drugi «пасус»."]);

        // Act
        EmailContent content = EmailLayout.Create(language, text, Url, Support);

        // Assert
        string html = WebUtility.HtmlDecode(content.HtmlBody);
        html.Should().Contain($"<html lang=\"{htmlLanguage}\">").And.Contain($"href=\"{Url}\"");
        foreach (string block in content.Body.Split("\n\n"))
        {
            html.Should().Contain(block.Replace("> ", string.Empty).Replace($": {Url}", string.Empty));
        }
    }

    [Fact]
    public void Create_ShouldEscapeTextInHtml_AndKeepLineBreaks()
    {
        // Arrange
        var text = new NotificationText(
            "<b>Naslov</b>", ["Profil „<img src=x>“"], "<script>alert(1)</script>\nTom & Džeri", ["<i>kraj</i>"]);

        // Act
        EmailContent content = EmailLayout.Create(Language.Sr, text, Url, Support);

        // Assert
        content.HtmlBody.Should().NotContainAny("<b>", "<img", "<script", "<i>");
        content.HtmlBody.Should().Contain("&lt;script&gt;alert(1)&lt;/script&gt;<br>Tom &amp; Džeri");
        content.Body.Should().Contain("> <script>alert(1)</script>\n> Tom & Džeri");
    }

    [Fact]
    public void Create_ShouldLoadNothingFromElsewhere()
    {
        // Act
        EmailContent content = EmailLayout.Create(Language.En, new NotificationText("Subject", ["Text"]), Url, Support);

        // Assert
        content.HtmlBody.Should().NotContainAny("<img", "<link", "<style", "<script", "src=", "url(", "@import");
        content.HtmlBody.Split("http").Should().HaveCount(2, "the link to the profile is the only URL");
    }
}
