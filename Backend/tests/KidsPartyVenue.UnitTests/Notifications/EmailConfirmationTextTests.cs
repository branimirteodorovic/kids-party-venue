using AwesomeAssertions;
using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Application.Notifications.EmailConfirmation;
using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.UnitTests.Notifications;

public sealed class EmailConfirmationTextTests
{
    [Fact]
    public void Create_ShouldSayHowLongTheLinkIsValid_InEveryLanguage()
    {
        // Act
        List<NotificationText> texts = LanguageCodes.All.Select(EmailConfirmationText.Create).ToList();
        List<string> labels = LanguageCodes.All.Select(EmailConfirmationText.GetLinkLabel).ToList();

        // Assert
        texts.Should().AllSatisfy(text =>
            text.Paragraphs.Should().HaveCount(3).And.ContainSingle(p => p.Contains($" {EmailConfirmationRules.LinkLifetimeHours} ")));
        texts.Select(text => text.Subject).Should().OnlyHaveUniqueItems();
        texts.SelectMany(text => text.Paragraphs).Should().OnlyHaveUniqueItems();
        labels.Should().OnlyHaveUniqueItems();
    }
}
