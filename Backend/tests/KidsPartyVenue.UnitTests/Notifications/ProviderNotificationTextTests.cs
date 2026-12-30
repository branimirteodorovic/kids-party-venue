using AwesomeAssertions;
using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Application.Notifications.ProviderApproved;
using KidsPartyVenue.Application.Notifications.ProviderBlocked;
using KidsPartyVenue.Application.Notifications.ProviderChangesRequested;
using KidsPartyVenue.Application.Notifications.ProviderHidden;
using KidsPartyVenue.Application.Notifications.ProviderPendingChangesApproved;
using KidsPartyVenue.Application.Notifications.ProviderPendingChangesReturned;
using KidsPartyVenue.Application.Notifications.ProviderRestored;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Notifications;

public sealed class ProviderNotificationTextTests
{
    private const string AdminText = "Slika nije vaša";

    private static readonly Dictionary<string, Func<Language, string, NotificationText>> Texts = new()
    {
        ["Approved"] = ProviderApprovedText.Create,
        ["ChangesRequested"] = (language, name) => ProviderChangesRequestedText.Create(language, name, AdminText),
        ["PendingChangesApproved"] = ProviderPendingChangesApprovedText.Create,
        ["PendingChangesReturned"] = (language, name) => ProviderPendingChangesReturnedText.Create(language, name, AdminText),
        ["Hidden"] = (language, name) => ProviderHiddenText.Create(language, name, AdminText),
        ["Blocked"] = (language, name) => ProviderBlockedText.Create(language, name, AdminText),
        ["RestoredFromHidden"] = (language, name) => ProviderRestoredText.Create(language, name, wasBlocked: false),
        ["RestoredFromBlocked"] = (language, name) => ProviderRestoredText.Create(language, name, wasBlocked: true)
    };

    public static TheoryData<string> AllTexts => new(Texts.Keys);

    [Theory]
    [MemberData(nameof(AllTexts))]
    public void Create_ShouldNameTheProfile_InEveryLanguage(string key)
    {
        // Arrange: the longest name a profile can have
        string name = new('Ž', Provider.NameMaxLength);

        // Act
        List<NotificationText> texts = LanguageCodes.All.Select(language => Texts[key](language, name)).ToList();

        // Assert
        texts.Should().AllSatisfy(text =>
        {
            text.Subject.Should().Contain(name);
            text.Subject.Length.Should().BeLessThanOrEqualTo(Notification.SubjectMaxLength);
            text.Paragraphs[0].Should().Contain(name);
        });
        texts.Select(text => text.Subject).Should().OnlyHaveUniqueItems();
        texts.SelectMany(text => text.Paragraphs.Concat(text.ParagraphsAfterQuote ?? [])).Should().OnlyHaveUniqueItems();
    }

    [Theory]
    [InlineData("ChangesRequested")]
    [InlineData("PendingChangesReturned")]
    [InlineData("Hidden")]
    [InlineData("Blocked")]
    public void Create_ShouldQuoteTheAdmin_OnlyInTheBody(string key)
    {
        // Act
        List<NotificationText> texts = LanguageCodes.All.Select(language => Texts[key](language, "Zvezdica")).ToList();

        // Assert
        texts.Should().AllSatisfy(text =>
        {
            text.Quote.Should().Be(AdminText);
            text.Subject.Should().NotContain(AdminText);
        });
    }

    [Fact]
    public void Create_ShouldDiffer_WhenEmailsAreAboutDifferentDecisions()
    {
        // Act
        IEnumerable<string> subjects = LanguageCodes.All
            .SelectMany(language => Texts.Values.Select(create => create(language, "Zvezdica").Subject));

        // Assert
        subjects.Should().OnlyHaveUniqueItems();
    }
}
