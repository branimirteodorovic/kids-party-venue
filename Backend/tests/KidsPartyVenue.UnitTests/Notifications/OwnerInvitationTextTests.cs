using AwesomeAssertions;
using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Application.Notifications.OwnerInvitation;
using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Notifications;

public sealed class OwnerInvitationTextTests
{
    [Fact]
    public void Create_ShouldNameTheProfile_AndSayHowLongTheLinkIsValid_InEveryLanguage()
    {
        // Arrange: the longest name a profile can have
        string name = new('Ž', Provider.NameMaxLength);

        // Act
        List<NotificationText> texts = LanguageCodes.All.Select(language => OwnerInvitationText.Create(language, name)).ToList();
        List<string> labels = LanguageCodes.All.Select(OwnerInvitationText.GetLinkLabel).ToList();

        // Assert
        texts.Should().AllSatisfy(text =>
        {
            text.Subject.Should().Contain(name);
            text.Subject.Length.Should().BeLessThanOrEqualTo(Notification.SubjectMaxLength);
            text.Paragraphs.Should().HaveCount(3);
            text.Paragraphs[0].Should().Contain(name);
            text.Paragraphs[1].Should().Contain($" {ProviderInvitation.ValidDays} ");
        });
        texts.Select(text => text.Subject).Should().OnlyHaveUniqueItems();
        texts.SelectMany(text => text.Paragraphs).Should().OnlyHaveUniqueItems();
        labels.Should().OnlyHaveUniqueItems();
    }

    [Theory]
    [InlineData(Language.Sr, "besplatno", "odgovorite na ovaj imejl")]
    [InlineData(Language.En, "free", "reply to this email")]
    [InlineData(Language.Ru, "бесплатно", "ответьте на это письмо")]
    public void Create_ShouldSayItIsFree_AndHowToRefuse(Language language, string free, string reply)
    {
        // Act
        NotificationText text = OwnerInvitationText.Create(language, "Balončić");

        // Assert
        text.Paragraphs[0].Should().Contain(free);
        text.Paragraphs[2].Should().Contain(reply);
    }
}
