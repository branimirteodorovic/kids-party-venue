using AwesomeAssertions;
using KidsPartyVenue.Application;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Infrastructure;
using KidsPartyVenue.Infrastructure.Outbox;
using KidsPartyVenue.IntegrationTests.Abstractions;
using KidsPartyVenue.IntegrationTests.Providers;
using KidsPartyVenue.IntegrationTests.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;

namespace KidsPartyVenue.IntegrationTests.Notifications;

/// <summary>From a stored domain event to the channel, with the real handlers and a channel that records.</summary>
public sealed class ProviderNotificationTests(IntegrationTestWebAppFactory factory) : ProviderEditorTestBase(factory), IAsyncLifetime
{
    private const string Reason = "Reason <1>";
    private const string RestoredFromBlocked = "RestoredFromBlocked";
    private const string RestoredFromHidden = "RestoredFromHidden";

    private static readonly DateTime Start = new(2026, 12, 30, 10, 0, 0, DateTimeKind.Utc);

    private readonly IntegrationTestWebAppFactory _factory = factory;
    private readonly TestClock _clock = new() { UtcNow = Start };
    private readonly RecordingChannel _channel = new();
    private ServiceProvider _services = null!;

    public async Task InitializeAsync()
    {
        await DbContext.OutboxMessages.ExecuteDeleteAsync();

        IConfiguration configuration = _factory.Services.GetRequiredService<IConfiguration>();
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton(configuration);
        services.AddSingleton<IDateTimeProvider>(_clock);
        services.AddApplication(typeof(ApplicationConfiguration).Assembly);
        services.AddInfrastructure(configuration, configuration.GetConnectionString("Database")!);
        services.RemoveAll<INotificationChannel>();
        services.AddSingleton<INotificationChannel>(_channel);
        _services = services.BuildServiceProvider();
    }

    public async Task DisposeAsync() => await _services.DisposeAsync();

    [Fact]
    public async Task Approval_ShouldNotifyEveryOwner_InTheirOwnLanguage()
    {
        // Arrange
        LoggedInUser serbian = await HttpClient.RegisterAndLoginAsync(Faker, preferredLanguage: "sr");
        LoggedInUser russian = await HttpClient.RegisterAndLoginAsync(Faker, preferredLanguage: "ru");
        Provider provider = await CreateOwnedProviderAsync(serbian, russian);
        await ApproveInEnglishAsync(provider.Id);

        // Act
        await ProcessAsync();

        // Assert
        _channel.Sent.Should().HaveCount(2);
        NotificationMessage toSerbian = _channel.Sent.Single(m => m.Address == serbian.Request.Email);
        toSerbian.Subject.Should().Be($"Profil „{provider.Name}“ je odobren");
        toSerbian.Body.Should().StartWith("Zdravo").And.Contain(provider.Name).And.Contain("Otvorite profil: http");
        NotificationMessage toRussian = _channel.Sent.Single(m => m.Address == russian.Request.Email);
        toRussian.Subject.Should().Be($"Профиль «{provider.Name}» одобрен");
        toRussian.Body.Should().Contain("Открыть профиль: http");

        Notification logged = await GetNotificationAsync(russian);
        logged.Id.Should().Be(toRussian.NotificationId);
        logged.Type.Should().Be(NotificationType.ProviderApproved);
        logged.Channel.Should().Be(NotificationChannel.Email);
        logged.Address.Should().Be(russian.Request.Email);
        logged.Language.Should().Be(Language.Ru);
        logged.Subject.Should().Be(toRussian.Subject);
        logged.CreatedAtUtc.Should().Be(Start);
        logged.SentAtUtc.Should().Be(Start);
        logged.Body.Should().BeNull();
        logged.HtmlBody.Should().BeNull();
        (await DbContext.OutboxMessages.AsNoTracking().ToListAsync()).Should().HaveCount(3)
            .And.OnlyContain(m => m.ProcessedAtUtc != null);
    }

    public static TheoryData<string, NotificationType, string, string> Decisions => new()
    {
        { nameof(ProviderApprovedDomainEvent), NotificationType.ProviderApproved, "is approved", "approved it" },
        { nameof(ProviderChangesRequestedDomainEvent), NotificationType.ProviderChangesRequested, "needs changes", $"> {Reason}" },
        { nameof(ProviderPendingChangesApprovedDomainEvent), NotificationType.ProviderPendingChangesApproved, "are approved", "new text is now" },
        { nameof(ProviderPendingChangesReturnedDomainEvent), NotificationType.ProviderPendingChangesReturned, "need corrections", $"> {Reason}" },
        { nameof(ProviderHiddenDomainEvent), NotificationType.ProviderHidden, "is hidden", $"> {Reason}" },
        { nameof(ProviderBlockedDomainEvent), NotificationType.ProviderBlocked, "is blocked", $"> {Reason}" },
        { RestoredFromBlocked, NotificationType.ProviderRestored, "no longer blocked", "go through our review" },
        { RestoredFromHidden, NotificationType.ProviderRestored, "no longer hidden", "see it again" }
    };

    [Theory]
    [MemberData(nameof(Decisions))]
    public async Task Decision_ShouldEmailTheOwner_WithReasonAndLink(string decision, NotificationType type, string subject, string body)
    {
        // Arrange
        LoggedInUser owner = await HttpClient.RegisterAndLoginAsync(Faker, preferredLanguage: "en");
        Provider provider = await CreateOwnedProviderAsync(owner);
        await AddMessageAsync(CreateEvent(decision, provider.Id));

        // Act
        await ProcessAsync();

        // Assert
        NotificationMessage sent = _channel.Sent.Should().ContainSingle().Subject;
        sent.Address.Should().Be(owner.Request.Email);
        sent.Subject.Should().Contain(provider.Name).And.Contain(subject);
        sent.Body.Should().Contain(provider.Name).And.Contain(body)
            .And.Contain("Open your profile: http://localhost:4200/en/panel/profil")
            .And.Contain("support@kidspartyvenue.localhost");
        sent.HtmlBody.Should().Contain("http://localhost:4200/en/panel/profil").And.NotContain("<1>");
        Notification logged = await GetNotificationAsync(owner);
        logged.Type.Should().Be(type);
        logged.Language.Should().Be(Language.En);
        logged.SentAtUtc.Should().Be(Start);
    }

    [Fact]
    public async Task Database_ShouldRejectHtmlBody_OnceSent()
    {
        // Arrange
        LoggedInUser owner = await HttpClient.RegisterAndLoginAsync(Faker);
        Provider provider = await CreateOwnedProviderAsync(owner);
        await AddApprovalAsync(provider.Id);
        await ProcessAsync();

        // Act
        Func<Task> act = () => DbContext.Notifications.Where(n => n.RecipientUserId == owner.UserId && n.Type != NotificationType.EmailConfirmation)
            .ExecuteUpdateAsync(s => s.SetProperty(n => n.HtmlBody, "<p>Tekst</p>"));

        // Assert
        (await act.Should().ThrowAsync<PostgresException>())
            .Which.ConstraintName.Should().Be("ck_notifications_html_body_until_sent");
    }

    [Fact]
    public async Task FailedSend_ShouldBeRetriedAlone()
    {
        // Arrange
        LoggedInUser reachable = await HttpClient.RegisterAndLoginAsync(Faker);
        LoggedInUser unreachable = await HttpClient.RegisterAndLoginAsync(Faker);
        Provider provider = await CreateOwnedProviderAsync(unreachable, reachable);
        await AddApprovalAsync(provider.Id);
        _channel.FailFor = unreachable.Request.Email;

        // Act
        await ProcessAsync();
        Notification afterFailure = await GetNotificationAsync(unreachable);
        List<OutboxMessage> waiting = await DbContext.OutboxMessages.AsNoTracking().Where(m => m.ProcessedAtUtc == null).ToListAsync();
        List<string> sentByFirstRun = _channel.Sent.Select(m => m.Address).ToList();

        _channel.FailFor = null;
        _clock.UtcNow = Start.AddMinutes(1);
        await ProcessAsync();

        // Assert
        sentByFirstRun.Should().Equal(reachable.Request.Email);
        afterFailure.SentAtUtc.Should().BeNull();
        afterFailure.Body.Should().NotBeNullOrEmpty();
        afterFailure.HtmlBody.Should().NotBeNullOrEmpty();
        OutboxMessage failed = waiting.Should().ContainSingle().Subject;
        failed.Type.Should().Be(nameof(NotificationCreatedDomainEvent));
        failed.Attempts.Should().Be(1);
        failed.LastError.Should().Contain("Mail server is down");

        _channel.Sent.Select(m => m.Address).Should().Equal(reachable.Request.Email, unreachable.Request.Email);
        _channel.Sent[1].NotificationId.Should().Be(afterFailure.Id);
        (await GetNotificationAsync(unreachable)).SentAtUtc.Should().Be(Start.AddMinutes(1));
    }

    [Fact]
    public async Task SentNotification_ShouldNotBeSentAgain()
    {
        // Arrange
        LoggedInUser owner = await HttpClient.RegisterAndLoginAsync(Faker);
        Provider provider = await CreateOwnedProviderAsync(owner);
        await AddApprovalAsync(provider.Id);
        await ProcessAsync();
        Notification notification = await GetNotificationAsync(owner);

        // Act: a second message for the same notification
        await AddMessageAsync(new NotificationCreatedDomainEvent(notification.Id, Start));
        await ProcessAsync();

        // Assert
        _channel.Sent.Should().ContainSingle();
        (await DbContext.OutboxMessages.CountAsync(m => m.ProcessedAtUtc == null)).Should().Be(0);
    }

    [Fact]
    public async Task Approval_ShouldSendNothing_WhenProfileIsUnclaimed()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        await AddApprovalAsync(providerId);

        // Act
        await ProcessAsync();

        // Assert
        _channel.Sent.Should().BeEmpty();
        (await DbContext.OutboxMessages.AsNoTracking().ToListAsync()).Should().ContainSingle()
            .Which.ProcessedAtUtc.Should().Be(Start);
    }

    private Task ProcessAsync() =>
        _services.GetRequiredService<OutboxProcessor>().ProcessDueMessagesAsync(CancellationToken.None);

    private Task<Notification> GetNotificationAsync(LoggedInUser recipient) =>
        DbContext.Notifications.AsNoTracking().SingleAsync(
            n => n.RecipientUserId == recipient.UserId && n.Type != NotificationType.EmailConfirmation);

    private async Task<Provider> CreateOwnedProviderAsync(params LoggedInUser[] owners)
    {
        // Registering stored an email of its own for each owner
        await DbContext.OutboxMessages.ExecuteDeleteAsync();

        Guid providerId = await CreateProviderAsync();
        Provider provider = await DbContext.Providers.Include(p => p.Members).SingleAsync(p => p.Id == providerId);
        foreach (LoggedInUser owner in owners)
        {
            provider.AddMember(owner.UserId, ProviderMemberRole.Owner, Start).IsSuccess.Should().BeTrue();
        }

        await DbContext.SaveChangesAsync();
        DbContext.ChangeTracker.Clear();

        return provider;
    }

    /// <summary>The admin approves a profile waiting for review, with the admin panel in English.</summary>
    private async Task ApproveInEnglishAsync(Guid providerId)
    {
        await DbContext.Providers.Where(p => p.Id == providerId)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.Status, ProviderStatus.PendingReview));
        uint version = (await GetAsAdminAsync(providerId)).Version;
        HttpClient.DefaultRequestHeaders.Add("Accept-Language", "en");

        await ReadVersionAsync(await SendAsync(
            HttpMethod.Post, $"admin/providers/{providerId}/approve", new { version }, await AdminTokenAsync()));
    }

    private static IDomainEvent CreateEvent(string decision, Guid providerId) =>
        decision switch
        {
            nameof(ProviderApprovedDomainEvent) => new ProviderApprovedDomainEvent(providerId, Start),
            nameof(ProviderChangesRequestedDomainEvent) => new ProviderChangesRequestedDomainEvent(providerId, Reason, Start),
            nameof(ProviderPendingChangesApprovedDomainEvent) => new ProviderPendingChangesApprovedDomainEvent(providerId, Start),
            nameof(ProviderPendingChangesReturnedDomainEvent) => new ProviderPendingChangesReturnedDomainEvent(providerId, Reason, Start),
            nameof(ProviderHiddenDomainEvent) => new ProviderHiddenDomainEvent(providerId, Reason, Start),
            nameof(ProviderBlockedDomainEvent) => new ProviderBlockedDomainEvent(providerId, Reason, Start),
            RestoredFromBlocked => new ProviderRestoredDomainEvent(providerId, true, Start),
            RestoredFromHidden => new ProviderRestoredDomainEvent(providerId, false, Start),
            _ => throw new ArgumentOutOfRangeException(nameof(decision), decision, "Unknown decision")
        };

    /// <summary>The message an approval writes, which <c>OutboxTests</c> covers.</summary>
    private Task AddApprovalAsync(Guid providerId) => AddMessageAsync(new ProviderApprovedDomainEvent(providerId, Start));

    private async Task AddMessageAsync(IDomainEvent domainEvent)
    {
        DbContext.OutboxMessages.Add(new OutboxMessage
        {
            Id = Guid.CreateVersion7(),
            Type = DomainEventSerializer.GetTypeName(domainEvent),
            Content = DomainEventSerializer.Serialize(domainEvent),
            OccurredAtUtc = domainEvent.OccurredAtUtc
        });
        await DbContext.SaveChangesAsync();
        DbContext.ChangeTracker.Clear();
    }

    private sealed class RecordingChannel : INotificationChannel
    {
        public NotificationChannel Channel => NotificationChannel.Email;

        public List<NotificationMessage> Sent { get; } = [];

        public string? FailFor { get; set; }

        public Task SendAsync(NotificationMessage message, CancellationToken cancellationToken)
        {
            if (message.Address == FailFor)
            {
                throw new InvalidOperationException("Mail server is down");
            }

            Sent.Add(message);

            return Task.CompletedTask;
        }
    }

    private sealed class TestClock : IDateTimeProvider
    {
        public DateTime UtcNow { get; set; }
    }
}
