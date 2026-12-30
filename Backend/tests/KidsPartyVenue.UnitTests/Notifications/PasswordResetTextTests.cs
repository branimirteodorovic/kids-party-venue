using AwesomeAssertions;
using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Application.Notifications.PasswordReset;
using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.UnitTests.Notifications;

public sealed class PasswordResetTextTests
{
    [Fact]
    public void Create_ShouldSayHowLongTheLinkIsValid_InEveryLanguage()
    {
        // Act
        List<NotificationText> texts = LanguageCodes.All.Select(PasswordResetText.Create).ToList();
        List<string> labels = LanguageCodes.All.Select(PasswordResetText.GetLinkLabel).ToList();

        // Assert
        texts.Should().AllSatisfy(text =>
            text.Paragraphs.Should().HaveCount(3).And.ContainSingle(p => p.Contains($" {AccountEmailRules.LinkLifetimeHours} ")));
        texts.Select(text => text.Subject).Should().OnlyHaveUniqueItems();
        texts.SelectMany(text => text.Paragraphs).Should().OnlyHaveUniqueItems();
        labels.Should().OnlyHaveUniqueItems();
    }
}
