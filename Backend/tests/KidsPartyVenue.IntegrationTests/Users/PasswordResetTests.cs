using System.Net;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using AwesomeAssertions;
using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Users;
using KidsPartyVenue.Infrastructure.Identity;
using KidsPartyVenue.Infrastructure.Outbox;
using KidsPartyVenue.IntegrationTests.Abstractions;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace KidsPartyVenue.IntegrationTests.Users;

public sealed partial class PasswordResetTests(IntegrationTestWebAppFactory factory) : BaseIntegrationTest(factory)
{
    private const string NewPassword = "new-password1";

    private readonly IntegrationTestWebAppFactory _factory = factory;

    [Fact]
    public async Task Forgot_ShouldStoreOneEmail_InThePreferredLanguage()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker, acceptLanguage: "en", preferredLanguage: "ru");

        // Act
        HttpResponseMessage response = await ForgotAsync(user.Request.Email.ToUpperInvariant());

        // Assert
        await ShouldBeEmptyNoContent(response);
        Notification email = (await GetEmailsAsync(user.UserId)).Should().ContainSingle().Subject;
        email.Address.Should().Be(user.Request.Email);
        email.Language.Should().Be(Language.Ru);
        email.Subject.Should().Be("Задайте новый пароль");
        email.Body.Should().Contain($"Задать пароль: http://localhost:4200/ru/nova-lozinka?userId={user.UserId}&token=");
    }

    [Fact]
    public async Task Forgot_ShouldAnswerTheSame_AndStoreNothing_WhenAddressIsUnknown()
    {
        // Arrange
        int before = await DbContext.Notifications.CountAsync();

        // Act
        HttpResponseMessage response = await ForgotAsync(UserRequests.NewEmail());

        // Assert
        await ShouldBeEmptyNoContent(response);
        (await DbContext.Notifications.CountAsync()).Should().Be(before);
    }

    [Fact]
    public async Task Forgot_ShouldReturnValidationError_WhenEmailIsMalformed()
    {
        // Act
        HttpResponseMessage response = await ForgotAsync("not-an-email");

        // Assert
        await ShouldFailWith(response, "General.Validation");
    }

    [Fact]
    public async Task Forgot_ShouldAnswerTheSame_AndStoreNothing_WithinTwoMinutes()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        await ForgotAsync(user.Request.Email);
        await MoveEmailsBackAsync(user.UserId, TimeSpan.FromSeconds(60));

        // Act
        HttpResponseMessage response = await ForgotAsync(user.Request.Email);

        // Assert
        await ShouldBeEmptyNoContent(response);
        (await GetEmailsAsync(user.UserId)).Should().ContainSingle();
    }

    [Fact]
    public async Task Forgot_ShouldStoreNothing_AfterFiveEmailsInADay_UntilTheDayIsOver()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        for (int i = 0; i < 5; i++)
        {
            await ForgotAsync(user.Request.Email);
            await MoveEmailsBackAsync(user.UserId, TimeSpan.FromMinutes(3));
        }

        int afterFive = (await GetEmailsAsync(user.UserId)).Count;

        // Act
        HttpResponseMessage sixth = await ForgotAsync(user.Request.Email);
        int afterSix = (await GetEmailsAsync(user.UserId)).Count;
        await MoveEmailsBackAsync(user.UserId, TimeSpan.FromHours(24));
        await ForgotAsync(user.Request.Email);
        int nextDay = (await GetEmailsAsync(user.UserId)).Count;

        // Assert
        await ShouldBeEmptyNoContent(sixth);
        afterFive.Should().Be(5);
        afterSix.Should().Be(5);
        nextDay.Should().Be(6);
    }

    [Fact]
    public async Task Forgot_ShouldStoreOneEmail_ForParallelRequests()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);

        // Act
        HttpResponseMessage[] responses = await Task.WhenAll(
            Enumerable.Range(0, 5).Select(_ => ForgotAsync(user.Request.Email)));

        // Assert
        responses.Should().OnlyContain(r => r.StatusCode == HttpStatusCode.NoContent);
        (await GetEmailsAsync(user.UserId)).Should().ContainSingle();
    }

    [Fact]
    public async Task Reset_ShouldReplaceThePassword_EndEverySession_AndConfirmTheEmail()
    {
        // Arrange: logged in on two devices, with another user's session next to them
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        LoggedInUser other = await HttpClient.RegisterAndLoginAsync(Faker);
        string secondDevice = (await LoginAsync(user, user.Request.Password)).GetRefreshTokenCookie()!;
        string token = await RequestTokenAsync(user);
        bool confirmedBefore = (await GetUserAsync(user.UserId)).EmailConfirmed;

        // Act
        HttpResponseMessage response = await ResetAsync(user.UserId, token);

        // Assert
        await ShouldBeEmptyNoContent(response);
        response.GetRefreshTokenCookie().Should().BeNull();
        (await HttpClient.RefreshAsync(user.RefreshToken)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await HttpClient.RefreshAsync(secondDevice)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await HttpClient.RefreshAsync(other.RefreshToken)).StatusCode.Should().Be(HttpStatusCode.OK);
        (await LoginAsync(user, user.Request.Password)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await LoginAsync(user, NewPassword)).StatusCode.Should().Be(HttpStatusCode.OK);
        confirmedBefore.Should().BeFalse();
        (await GetUserAsync(user.UserId)).EmailConfirmed.Should().BeTrue();
    }

    [Fact]
    public async Task Reset_ShouldEndEveryLinkSentBefore()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        string first = await RequestTokenAsync(user);
        string second = await RequestTokenAsync(user);
        string third = await RequestTokenAsync(user);

        // Act: asking again kept the earlier links working
        HttpResponseMessage reset = await ResetAsync(user.UserId, second);
        HttpResponseMessage[] later =
        [
            await ResetAsync(user.UserId, first),
            await ResetAsync(user.UserId, second),
            await ResetAsync(user.UserId, third)
        ];

        // Assert
        reset.StatusCode.Should().Be(HttpStatusCode.NoContent);
        foreach (HttpResponseMessage response in later)
        {
            await ShouldFailWith(response, UserErrors.InvalidPasswordResetToken.Code);
        }
    }

    [Fact]
    public async Task Reset_ShouldSucceedOnce_ForParallelRequests()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        string token = await RequestTokenAsync(user);

        // Act
        HttpResponseMessage[] responses = await Task.WhenAll(
            Enumerable.Range(0, 5).Select(_ => ResetAsync(user.UserId, token)));

        // Assert
        responses.Should().ContainSingle(r => r.StatusCode == HttpStatusCode.NoContent);
        foreach (HttpResponseMessage response in responses.Where(r => r.StatusCode != HttpStatusCode.NoContent))
        {
            await ShouldFailWith(response, UserErrors.InvalidPasswordResetToken.Code);
        }
    }

    [Fact]
    public async Task Reset_ShouldReturnTheSameError_ForEveryBadToken()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        LoggedInUser other = await HttpClient.RegisterAndLoginAsync(Faker);
        string confirmationToken = await GetLatestTokenAsync(user.UserId, NotificationType.EmailConfirmation);
        string token = await RequestTokenAsync(user);
        char middle = token[token.Length / 2];
        string changed = $"{token[..(token.Length / 2)]}{(middle == 'A' ? 'B' : 'A')}{token[(token.Length / 2 + 1)..]}";

        // Act
        HttpResponseMessage[] responses =
        [
            await ResetAsync(user.UserId, "not a token!"),
            await ResetAsync(user.UserId, "abcd"),
            await ResetAsync(user.UserId, changed),
            await ResetAsync(user.UserId, confirmationToken),
            await ResetAsync(user.UserId, await RequestTokenAsync(other)),
            await ResetAsync(Guid.CreateVersion7(), token)
        ];

        // Assert
        foreach (HttpResponseMessage response in responses)
        {
            await ShouldFailWith(response, UserErrors.InvalidPasswordResetToken.Code);
        }

        (await GetUserAsync(user.UserId)).EmailConfirmed.Should().BeFalse();
        (await LoginAsync(user, user.Request.Password)).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Reset_ShouldFail_WhenTokenHasExpired()
    {
        // Arrange: a lifetime that is over as soon as the token exists
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        string token = await RequestTokenAsync(user);
        await using WebApplicationFactory<Program> expiringFactory = _factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
                services.Configure<DataProtectionTokenProviderOptions>(o => o.TokenLifespan = TimeSpan.FromMinutes(-1))));
        using HttpClient client = expiringFactory.CreateClient(new WebApplicationFactoryClientOptions
        {
            HandleCookies = false,
            BaseAddress = new Uri("http://localhost/api/")
        });

        // Act
        HttpResponseMessage expired = await client.PostAsJsonAsync(
            "auth/reset-password", new { user.UserId, token, password = NewPassword });
        HttpResponseMessage inTime = await ResetAsync(user.UserId, token);

        // Assert: the same token works where the lifetime is the real one
        await ShouldFailWith(expired, UserErrors.InvalidPasswordResetToken.Code);
        inTime.StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    [Theory]
    [InlineData("short1")]
    [InlineData("password-without-digit")]
    public async Task Reset_ShouldKeepTheLinkWorking_WhenPasswordIsWeak(string weakPassword)
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        string token = await RequestTokenAsync(user);

        // Act
        HttpResponseMessage weak = await ResetAsync(user.UserId, token, weakPassword);
        bool confirmedAfterWeak = (await GetUserAsync(user.UserId)).EmailConfirmed;
        HttpResponseMessage strong = await ResetAsync(user.UserId, token);

        // Assert
        await ShouldFailWith(weak, "General.Validation");
        confirmedAfterWeak.Should().BeFalse();
        strong.StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task Reset_ShouldEndALockout()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        for (int i = 0; i < 5; i++)
        {
            await LoginAsync(user, "wrong-password1");
        }

        HttpResponseMessage lockedOut = await LoginAsync(user, user.Request.Password);

        // Act
        await ResetAsync(user.UserId, await RequestTokenAsync(user));

        // Assert
        lockedOut.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await LoginAsync(user, NewPassword)).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task LoginAndRefresh_ShouldSaveNoSession_WhenAResetFinishesFirst(bool login)
    {
        // Arrange: a reset that has changed the account but isn't committed yet
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        int sessionsBefore = await DbContext.RefreshTokens.CountAsync(t => t.UserId == user.UserId);
        await using IDbContextTransaction reset = await DbContext.Database.BeginTransactionAsync();
        await DbContext.Users.Where(u => u.Id == user.UserId)
            .ExecuteUpdateAsync(s => s.SetProperty(u => u.SecurityStamp, "changed"));

        // Act
        Task<HttpResponseMessage> request = login
            ? LoginAsync(user, user.Request.Password)
            : HttpClient.RefreshAsync(user.RefreshToken);
        await WaitUntilBlockedAsync(request);
        await reset.CommitAsync();
        HttpResponseMessage response = await request;

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await DbContext.RefreshTokens.CountAsync(t => t.UserId == user.UserId)).Should().Be(sessionsBefore);
    }

    [Fact]
    public async Task Refresh_ShouldSaveNoSession_WhenAResetFinishesBetweenReadingTheTokenAndTheUser()
    {
        // Arrange: the table lock stops the refresh after it has read its token, and before it reads the user
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        await using IDbContextTransaction reset = await DbContext.Database.BeginTransactionAsync();
        await DbContext.Database.ExecuteSqlAsync($"LOCK TABLE identity.users IN ACCESS EXCLUSIVE MODE");

        // Act
        Task<HttpResponseMessage> request = HttpClient.RefreshAsync(user.RefreshToken);
        await WaitUntilBlockedAsync(request);
        await DbContext.Users.Where(u => u.Id == user.UserId)
            .ExecuteUpdateAsync(s => s.SetProperty(u => u.SecurityStamp, "changed"));
        await DbContext.RefreshTokens.Where(t => t.UserId == user.UserId)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAtUtc, DateTime.UtcNow));
        await reset.CommitAsync();
        HttpResponseMessage response = await request;

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await DbContext.RefreshTokens.CountAsync(t => t.UserId == user.UserId)).Should().Be(1);
    }

    [Fact]
    public async Task Reset_ShouldRevokeASession_ThatIsBeingSaved()
    {
        // Arrange: a login that has saved its token but isn't committed yet
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        string token = await RequestTokenAsync(user);
        await using IDbContextTransaction login = await DbContext.Database.BeginTransactionAsync();
        await DbContext.Database.ExecuteSqlAsync($"SELECT 1 FROM identity.users WHERE id = {user.UserId} FOR SHARE");
        var session = new RefreshToken
        {
            Id = Guid.CreateVersion7(),
            UserId = user.UserId,
            FamilyId = Guid.CreateVersion7(),
            TokenHash = UserRequests.HashRefreshToken(Guid.NewGuid().ToString()),
            CreatedAtUtc = DateTime.UtcNow,
            ExpiresAtUtc = DateTime.UtcNow.AddDays(1)
        };
        DbContext.RefreshTokens.Add(session);
        await DbContext.SaveChangesAsync();

        // Act
        Task<HttpResponseMessage> request = ResetAsync(user.UserId, token);
        await WaitUntilBlockedAsync(request);
        await login.CommitAsync();
        HttpResponseMessage response = await request;

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await DbContext.RefreshTokens.AsNoTracking().Where(t => t.UserId == user.UserId).ToListAsync())
            .Should().HaveCount(2).And.OnlyContain(t => t.RevokedAtUtc != null);
    }

    [Fact]
    public async Task Token_ShouldNeverBeInTheOutbox_AndBeGoneOnceSent()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        await DbContext.OutboxMessages.ExecuteDeleteAsync();
        string token = await RequestTokenAsync(user);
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

    private static async Task ShouldBeEmptyNoContent(HttpResponseMessage response)
    {
        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await response.Content.ReadAsStringAsync()).Should().BeEmpty();
    }

    private static async Task ShouldFailWith(HttpResponseMessage response, string errorCode)
    {
        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        ProblemDetails? problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        problem!.Title.Should().Be(errorCode);
    }

    private Task<HttpResponseMessage> ForgotAsync(string email) =>
        HttpClient.PostAsJsonAsync("auth/forgot-password", new { email });

    private Task<HttpResponseMessage> ResetAsync(Guid userId, string token, string password = NewPassword) =>
        HttpClient.PostAsJsonAsync("auth/reset-password", new { userId, token, password });

    private Task<HttpResponseMessage> LoginAsync(LoggedInUser user, string password) =>
        HttpClient.LoginAsync(user.Request.Email, password);

    private Task<User> GetUserAsync(Guid userId) => DbContext.Users.AsNoTracking().SingleAsync(u => u.Id == userId);

    private Task<List<Notification>> GetEmailsAsync(Guid userId, NotificationType type = NotificationType.PasswordReset) =>
        DbContext.Notifications.AsNoTracking()
            .Where(n => n.RecipientUserId == userId && n.Type == type)
            .OrderBy(n => n.CreatedAtUtc)
            .ToListAsync();

    /// <summary>Asks for a link, past the limit of one in two minutes, and returns its token.</summary>
    private async Task<string> RequestTokenAsync(LoggedInUser user)
    {
        await MoveEmailsBackAsync(user.UserId, TimeSpan.FromMinutes(3));
        await ForgotAsync(user.Request.Email);

        return await GetLatestTokenAsync(user.UserId, NotificationType.PasswordReset);
    }

    private async Task<string> GetLatestTokenAsync(Guid userId, NotificationType type) =>
        TokenInLink().Match((await GetEmailsAsync(userId, type)).Last().Body!).Groups[1].Value;

    private Task<int> MoveEmailsBackAsync(Guid userId, TimeSpan by) =>
        DbContext.Notifications.Where(n => n.RecipientUserId == userId)
            .ExecuteUpdateAsync(s => s.SetProperty(n => n.CreatedAtUtc, n => n.CreatedAtUtc - by));

    /// <summary>Waits until the request is stuck on a lock that the test's transaction holds.</summary>
    private async Task WaitUntilBlockedAsync(Task request)
    {
        for (int i = 0; i < 200; i++)
        {
            int waiting = (await DbContext.Database
                .SqlQuery<int>($"SELECT count(*)::int FROM pg_locks WHERE NOT granted").ToListAsync()).Single();
            if (waiting > 0)
            {
                return;
            }

            request.IsCompleted.Should().BeFalse("the request should wait for the lock");
            await Task.Delay(50);
        }

        throw new TimeoutException("The request never waited for the lock");
    }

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
}
