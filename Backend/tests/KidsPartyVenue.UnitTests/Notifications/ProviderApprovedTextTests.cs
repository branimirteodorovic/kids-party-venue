using AwesomeAssertions;
using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Application.Notifications.ProviderApproved;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Notifications;

public sealed class ProviderApprovedTextTests
{
    [Fact]
    public void Create_ShouldNameTheProfile_InEveryLanguage()
    {
        // Arrange: the longest name a profile can have
        string name = new('Ž', Provider.NameMaxLength);

        // Act
        List<NotificationText> texts = LanguageCodes.All.Select(language => ProviderApprovedText.Create(language, name)).ToList();

        // Assert
        texts.Should().AllSatisfy(text =>
        {
            text.Subject.Should().Contain(name);
            text.Subject.Length.Should().BeLessThanOrEqualTo(Notification.SubjectMaxLength);
            text.Body.Should().Contain(name);
        });
        texts.Select(text => text.Body).Should().OnlyHaveUniqueItems();
    }
}
