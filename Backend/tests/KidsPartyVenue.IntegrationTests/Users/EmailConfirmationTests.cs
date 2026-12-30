using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using AwesomeAssertions;
using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Application.Users.GetCurrentUser;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Users;
using KidsPartyVenue.Infrastructure.Outbox;
using KidsPartyVenue.IntegrationTests.Abstractions;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace KidsPartyVenue.IntegrationTests.Users;

public sealed partial class EmailConfirmationTests(IntegrationTestWebAppFactory factory) : BaseIntegrationTest(factory)
{
    private readonly IntegrationTestWebAppFactory _factory = factory;

    [Fact]
    public async Task Register_ShouldStoreOneEmail_InThePreferredLanguage()
    {
        // Act: the request itself is in English
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker, acceptLanguage: "en", preferredLanguage: "ru");

        // Assert
        Notification email = (await GetEmailsAsync(user.UserId)).Should().ContainSingle().Subject;
        email.Address.Should().Be(user.Request.Email);
        email.Language.Should().Be(Language.Ru);
        email.Subject.Should().Be("Подтвердите адрес электронной почты");
        email.Body.Should().Contain($"Подтвердить адрес: http://localhost:4200/ru/potvrda-imejla?userId={user.UserId}&token=");
        email.SentAtUtc.Should().BeNull();
    }

    [Fact]
    public async Task Register_ShouldCreateNoAccount_WhenTheEmailCannotBeStored()
    {
        // Arrange
        await using WebApplicationFactory<Program> failingFactory = _factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
                services.AddScoped<INotificationRepository, ThrowingNotificationRepository>()));
        using HttpClient client = CreateClient(failingFactory);
        RegisterRequest request = UserRequests.NewRegisterRequest(Faker);

        // Act
        HttpResponseMessage response = await client.RegisterAsync(request);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.InternalServerError);
        (await DbContext.Users.AnyAsync(u => u.Email == request.Email)).Should().BeFalse();
    }

    [Fact]
    public async Task Confirm_ShouldConfirmTheEmail_AndAcceptTheSameLinkAgain()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        string token = await GetTokenAsync(user.UserId);
        bool before = await IsConfirmedAsync(user);

        // Act
        HttpResponseMessage first = await ConfirmAsync(user.UserId, token);
        HttpResponseMessage second = await ConfirmAsync(user.UserId, token);

        // Assert
        before.Should().BeFalse();
        first.StatusCode.Should().Be(HttpStatusCode.NoContent);
        second.StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await IsConfirmedAsync(user)).Should().BeTrue();
    }

    [Fact]
    public async Task Confirm_ShouldSucceed_ForParallelRequests()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        string token = await GetTokenAsync(user.UserId);

        // Act
        HttpResponseMessage[] responses = await Task.WhenAll(
            Enumerable.Range(0, 5).Select(_ => ConfirmAsync(user.UserId, token)));

        // Assert
        responses.Should().OnlyContain(r => r.StatusCode == HttpStatusCode.NoContent);
        (await IsConfirmedAsync(user)).Should().BeTrue();
    }

    [Fact]
    public async Task Confirm_ShouldReturnTheSameError_ForEveryBadToken()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        LoggedInUser other = await HttpClient.RegisterAndLoginAsync(Faker);
        string token = await GetTokenAsync(user.UserId);
        char middle = token[token.Length / 2];
        string changed = $"{token[..(token.Length / 2)]}{(middle == 'A' ? 'B' : 'A')}{token[(token.Length / 2 + 1)..]}";

        // Act
        HttpResponseMessage[] responses =
        [
            await ConfirmAsync(user.UserId, "not a token!"),
            await ConfirmAsync(user.UserId, "abcd"),
            await ConfirmAsync(user.UserId, changed),
            await ConfirmAsync(user.UserId, await GetTokenAsync(other.UserId)),
            await ConfirmAsync(Guid.CreateVersion7(), token)
        ];

        // Assert
        foreach (HttpResponseMessage response in responses)
        {
            await ShouldFailWith(response, HttpStatusCode.BadRequest, UserErrors.InvalidConfirmationToken.Code);
        }

        (await IsConfirmedAsync(user)).Should().BeFalse();
    }

    [Fact]
    public async Task Confirm_ShouldFail_WhenTokenHasExpired()
    {
        // Arrange: a lifetime that is over as soon as the token exists
        await using WebApplicationFactory<Program> expiringFactory = _factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
                services.Configure<DataProtectionTokenProviderOptions>(o => o.TokenLifespan = TimeSpan.FromMinutes(-1))));
        using HttpClient client = CreateClient(expiringFactory);
        LoggedInUser user = await client.RegisterAndLoginAsync(Faker);

        // Act
        HttpResponseMessage response = await client.PostAsJsonAsync(
            "auth/confirm-email", new { user.UserId, token = await GetTokenAsync(user.UserId) });

        // Assert
        await ShouldFailWith(response, HttpStatusCode.BadRequest, UserErrors.InvalidConfirmationToken.Code);
    }

    [Fact]
    public void TokenLifetime_ShouldBeOneDay()
    {
        // Act
        DataProtectionTokenProviderOptions options = _factory.Services
            .GetRequiredService<Microsoft.Extensions.Options.IOptions<DataProtectionTokenProviderOptions>>().Value;

        // Assert
        options.TokenLifespan.Should().Be(TimeSpan.FromHours(24));
    }

    [Fact]
    public async Task Resend_ShouldStoreAnotherEmail_AndKeepTheFirstLinkValid()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        string firstToken = await GetTokenAsync(user.UserId);
        await MoveEmailsBackAsync(user.UserId, TimeSpan.FromMinutes(3));

        // Act
        HttpResponseMessage response = await ResendAsync(user.AccessToken);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await GetEmailsAsync(user.UserId)).Should().HaveCount(2);
        (await ConfirmAsync(user.UserId, firstToken)).StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task Resend_ShouldStoreOneEmail_ForParallelRequests()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        await MoveEmailsBackAsync(user.UserId, TimeSpan.FromMinutes(3));

        // Act
        HttpResponseMessage[] responses = await Task.WhenAll(
            Enumerable.Range(0, 5).Select(_ => ResendAsync(user.AccessToken)));

        // Assert
        responses.Should().ContainSingle(r => r.StatusCode == HttpStatusCode.NoContent);
        responses.Count(r => r.StatusCode == HttpStatusCode.Conflict).Should().Be(4);
        (await GetEmailsAsync(user.UserId)).Should().HaveCount(2);
    }

    [Fact]
    public async Task Resend_ShouldFail_WhenAnEmailWasStoredLessThanTwoMinutesAgo()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        await MoveEmailsBackAsync(user.UserId, TimeSpan.FromSeconds(60));

        // Act
        HttpResponseMessage response = await ResendAsync(user.AccessToken);

        // Assert
        await ShouldFailWith(response, HttpStatusCode.Conflict, UserErrors.ConfirmationEmailLimit.Code);
        (await GetEmailsAsync(user.UserId)).Should().ContainSingle();
    }

    [Fact]
    public async Task Resend_ShouldFail_AfterFiveEmailsInADay_UntilTheDayIsOver()
    {
        // Arrange: registration sent the first one
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        for (int i = 0; i < 4; i++)
        {
            await MoveEmailsBackAsync(user.UserId, TimeSpan.FromMinutes(3));
            (await ResendAsync(user.AccessToken)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        }

        await MoveEmailsBackAsync(user.UserId, TimeSpan.FromMinutes(3));

        // Act
        HttpResponseMessage sixth = await ResendAsync(user.AccessToken);
        await MoveEmailsBackAsync(user.UserId, TimeSpan.FromHours(24));
        HttpResponseMessage nextDay = await ResendAsync(user.AccessToken);

        // Assert
        await ShouldFailWith(sixth, HttpStatusCode.Conflict, UserErrors.ConfirmationEmailLimit.Code);
        nextDay.StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task Resend_ShouldFail_WhenEmailIsAlreadyConfirmed()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        await ConfirmAsync(user.UserId, await GetTokenAsync(user.UserId));

        // Act
        HttpResponseMessage response = await ResendAsync(user.AccessToken);

        // Assert
        await ShouldFailWith(response, HttpStatusCode.Conflict, UserErrors.EmailAlreadyConfirmed.Code);
    }

    [Fact]
    public async Task Resend_ShouldReturnUnauthorized_WhenTokenIsMissing()
    {
        // Act
        HttpResponseMessage response = await ResendAsync(accessToken: null);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Token_ShouldNeverBeInTheOutbox_AndBeGoneOnceSent()
    {
        // Arrange
        await DbContext.OutboxMessages.ExecuteDeleteAsync();
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        string token = await GetTokenAsync(user.UserId);
        var channel = new RecordingChannel();
        await using WebApplicationFactory<Program> sendingFactory = _factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<INotificationChannel>();
                services.AddSingleton<INotificationChannel>(channel);
            }));

        // Act
        await sendingFactory.Services.GetRequiredService<OutboxProcessor>().ProcessDueMessagesAsync(CancellationToken.None);

        // Assert
        NotificationMessage sent = channel.Sent.Should().ContainSingle().Subject;
        sent.Body.Should().Contain(token);
        sent.HtmlBody.Should().Contain(token);
        Notification logged = (await GetEmailsAsync(user.UserId)).Single();
        logged.SentAtUtc.Should().NotBeNull();
        logged.Body.Should().BeNull();
        logged.HtmlBody.Should().BeNull();
        OutboxMessage message = await DbContext.OutboxMessages.AsNoTracking().SingleAsync();
        message.Content.Should().Contain(logged.Id.ToString()).And.NotContain(token);
    }

    private static HttpClient CreateClient(WebApplicationFactory<Program> factory) =>
        factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            HandleCookies = false,
            BaseAddress = new Uri("http://localhost/api/")
        });

    private static async Task ShouldFailWith(HttpResponseMessage response, HttpStatusCode statusCode, string errorCode)
    {
        response.StatusCode.Should().Be(statusCode);
        ProblemDetails? problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        problem!.Title.Should().Be(errorCode);
    }

    private Task<HttpResponseMessage> ConfirmAsync(Guid userId, string token) =>
        HttpClient.PostAsJsonAsync("auth/confirm-email", new { userId, token });

    private Task<HttpResponseMessage> ResendAsync(string? accessToken)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "users/me/email-confirmation");
        if (accessToken is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        }

        return HttpClient.SendAsync(request);
    }

    private async Task<bool> IsConfirmedAsync(LoggedInUser user)
    {
        HttpResponseMessage response = await HttpClient.GetCurrentUserAsync(user.AccessToken);

        return (await response.Content.ReadFromJsonAsync<CurrentUserResponse>())!.EmailConfirmed;
    }

    private Task<List<Notification>> GetEmailsAsync(Guid userId) =>
        DbContext.Notifications.AsNoTracking()
            .Where(n => n.RecipientUserId == userId && n.Type == NotificationType.EmailConfirmation)
            .ToListAsync();

    /// <summary>The token from the link in the user's only email, as the site's page would read it.</summary>
    private async Task<string> GetTokenAsync(Guid userId) =>
        TokenInLink().Match((await GetEmailsAsync(userId)).Single().Body!).Groups[1].Value;

    private Task<int> MoveEmailsBackAsync(Guid userId, TimeSpan by) =>
        DbContext.Notifications.Where(n => n.RecipientUserId == userId)
            .ExecuteUpdateAsync(s => s.SetProperty(n => n.CreatedAtUtc, n => n.CreatedAtUtc - by));

    [GeneratedRegex(@"&token=(\S+)")]
    private static partial Regex TokenInLink();

    private sealed class RecordingChannel : INotificationChannel
    {
        public NotificationChannel Channel => NotificationChannel.Email;

        public List<NotificationMessage> Sent { get; } = [];

        public Task SendAsync(NotificationMessage message, CancellationToken cancellationToken)
        {
            Sent.Add(message);

            return Task.CompletedTask;
        }
    }

    private sealed class ThrowingNotificationRepository : INotificationRepository
    {
        public Task<Notification?> GetByIdAsync(Guid notificationId, CancellationToken cancellationToken) =>
            Task.FromResult<Notification?>(null);

        public Task<IReadOnlyList<DateTime>> GetCreationTimesAsync(
            Guid recipientUserId, NotificationType type, DateTime sinceUtc, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<DateTime>>([]);

        public void Insert(Notification notification) => throw new InvalidOperationException("Simulated insert failure");
    }
}
