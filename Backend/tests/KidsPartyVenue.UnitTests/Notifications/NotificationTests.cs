using AwesomeAssertions;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;

namespace KidsPartyVenue.UnitTests.Notifications;

public sealed class NotificationTests
{
    private static readonly DateTime Now = new(2026, 12, 30, 10, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Create_ShouldReturnUnsentNotification_AndRaiseEvent()
    {
        // Arrange
        var userId = Guid.CreateVersion7();

        // Act
        Result<Notification> result = Notification.Create(
            NotificationType.ProviderApproved, NotificationChannel.Email, userId, " ana@example.test ", Language.Ru, "Naslov", "Tekst", "<p>Tekst</p>", Now);

        // Assert
        Notification notification = result.Value;
        notification.RecipientUserId.Should().Be(userId);
        notification.Address.Should().Be("ana@example.test");
        notification.Language.Should().Be(Language.Ru);
        notification.Subject.Should().Be("Naslov");
        notification.Body.Should().Be("Tekst");
        notification.HtmlBody.Should().Be("<p>Tekst</p>");
        notification.CreatedAtUtc.Should().Be(Now);
        notification.SentAtUtc.Should().BeNull();
        notification.DomainEvents.Should().Equal(new NotificationCreatedDomainEvent(notification.Id, Now));
    }

    [Fact]
    public void Create_ShouldPutSubjectOnOneLine()
    {
        // Act
        Result<Notification> result = Create(subject: " Profil „Žurka\r\nBcc: x“\tje odobren ");

        // Assert
        result.Value.Subject.Should().Be("Profil „Žurka Bcc: x“ je odobren");
    }

    public static TheoryData<string, string, string, Error> InvalidValues => new()
    {
        { " ", "Naslov", "Tekst", NotificationErrors.AddressRequired },
        { new string('a', Notification.AddressMaxLength + 1), "Naslov", "Tekst", NotificationErrors.AddressTooLong },
        { "ana@example.test", " \n", "Tekst", NotificationErrors.SubjectRequired },
        { "ana@example.test", new string('a', Notification.SubjectMaxLength + 1), "Tekst", NotificationErrors.SubjectTooLong },
        { "ana@example.test", "Naslov", " ", NotificationErrors.BodyRequired }
    };

    [Theory]
    [MemberData(nameof(InvalidValues))]
    public void Create_ShouldFail_WhenValueIsMissingOrTooLong(string address, string subject, string body, Error error)
    {
        // Act
        Result<Notification> result = Create(address, subject, body);

        // Assert
        result.Error.Should().Be(error);
    }

    [Fact]
    public void Create_ShouldFail_WhenLanguageIsUndefined()
    {
        // Act
        Result<Notification> result = Create(language: (Language)42);

        // Assert
        result.Error.Should().Be(LocalizationErrors.UnsupportedLanguage);
    }

    [Fact]
    public void MarkSent_ShouldSetTimeAndRemoveBothBodies()
    {
        // Arrange
        Notification notification = Create().Value;

        // Act
        Result result = notification.MarkSent(Now.AddMinutes(1));

        // Assert
        result.IsSuccess.Should().BeTrue();
        notification.SentAtUtc.Should().Be(Now.AddMinutes(1));
        notification.Body.Should().BeNull();
        notification.HtmlBody.Should().BeNull();
    }

    [Fact]
    public void MarkSent_ShouldFail_WhenAlreadySent()
    {
        // Arrange
        Notification notification = Create().Value;
        notification.MarkSent(Now.AddMinutes(1));

        // Act
        Result result = notification.MarkSent(Now.AddMinutes(2));

        // Assert
        result.Error.Should().Be(NotificationErrors.AlreadySent);
        notification.SentAtUtc.Should().Be(Now.AddMinutes(1));
    }

    private static Result<Notification> Create(
        string address = "ana@example.test", string subject = "Naslov", string body = "Tekst", Language language = Language.Sr) =>
        Notification.Create(NotificationType.ProviderApproved, NotificationChannel.Email, null, address, language, subject, body, "<p>Tekst</p>", Now);
}
