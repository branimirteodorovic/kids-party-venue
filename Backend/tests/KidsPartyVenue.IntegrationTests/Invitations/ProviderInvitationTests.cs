using System.Net;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using AwesomeAssertions;
using KidsPartyVenue.Application.Invitations.GetProviderInvitations;
using KidsPartyVenue.Application.Invitations.InviteProviderOwner;
using KidsPartyVenue.Application.Invitations.OpenInvitation;
using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Infrastructure.Outbox;
using KidsPartyVenue.IntegrationTests.Abstractions;
using KidsPartyVenue.IntegrationTests.Providers;
using KidsPartyVenue.IntegrationTests.Users;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace KidsPartyVenue.IntegrationTests.Invitations;

public sealed partial class ProviderInvitationTests(IntegrationTestWebAppFactory factory) : ProviderEditorTestBase(factory)
{
    private readonly IntegrationTestWebAppFactory _factory = factory;

    [Fact]
    public async Task Invite_ShouldStoreTheEmail_AndNotReturnTheLink_WhenAnAddressIsGiven()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string name = (await GetAsAdminAsync(providerId)).Name;
        string address = UserRequests.NewEmail();

        // Act
        HttpResponseMessage response = await InviteAsync(providerId, address, "ru");

        // Assert
        InviteProviderOwnerResponse body = await ReadInvitedAsync(response);
        body.Link.Should().BeNull();
        ProviderInvitation saved = await DbContext.ProviderInvitations.AsNoTracking().SingleAsync(i => i.ProviderId == providerId);
        saved.Id.Should().Be(body.Id);
        saved.Email.Should().Be(address);
        saved.Language.Should().Be(Language.Ru);
        saved.ExpiresAtUtc.Should().Be(saved.CreatedAtUtc.AddDays(7));
        saved.InvitedByUserId.Should().NotBeEmpty();
        Notification email = await GetEmailAsync(address);
        email.Type.Should().Be(NotificationType.ProviderInvitation);
        email.RecipientUserId.Should().BeNull();
        email.Language.Should().Be(Language.Ru);
        email.Subject.Should().Contain(name);
        email.Body.Should().Contain("Посмотреть профиль: http://localhost:4200/ru/preuzmi-profil?token=");
        (await OpenAsync(TokenIn(email.Body!))).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Invite_ShouldReturnTheLink_AndStoreNoEmail_WhenSentByHand()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        int emailsBefore = await CountInvitationEmailsAsync();

        // Act
        InviteProviderOwnerResponse body = await ReadInvitedAsync(await InviteAsync(providerId, null, "sr"));

        // Assert
        body.Link.Should().StartWith("http://localhost:4200/preuzmi-profil?token=");
        (await CountInvitationEmailsAsync()).Should().Be(emailsBefore);
        ProviderInvitation saved = await DbContext.ProviderInvitations.AsNoTracking().SingleAsync(i => i.Id == body.Id);
        saved.Email.Should().BeNull();
        saved.TokenHash.Should().HaveLength(64).And.NotContain(TokenIn(body.Link!));
    }

    [Theory]
    [InlineData("")]
    [InlineData("not-an-email")]
    public async Task Invite_ShouldReturnValidationError_WhenEmailIsInvalid(string email)
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();

        // Act
        HttpResponseMessage response = await InviteAsync(providerId, email, "sr");

        // Assert
        await ShouldFailWith(response, HttpStatusCode.BadRequest, "General.Validation");
        (await ListAsync(providerId)).Should().BeEmpty();
    }

    [Fact]
    public async Task Invite_ShouldReturnNotFound_WhenProviderIsUnknown()
    {
        // Act
        HttpResponseMessage response = await InviteAsync(Guid.CreateVersion7(), null, "sr");

        // Assert
        await ShouldFailWith(response, HttpStatusCode.NotFound, "Providers.NotFound");
    }

    [Fact]
    public async Task Invite_ShouldReturnConflict_AndStoreNothing_WhenProviderIsClaimed()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        await DbContext.Providers.Where(p => p.Id == providerId)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.ClaimedAtUtc, DateTime.UtcNow));

        // Act
        HttpResponseMessage response = await InviteAsync(providerId, UserRequests.NewEmail(), "sr");

        // Assert
        await ShouldFailWith(response, HttpStatusCode.Conflict, "Providers.AlreadyClaimed");
        (await ListAsync(providerId)).Should().BeEmpty();
    }

    [Fact]
    public async Task Invite_ShouldCancelTheEarlierLink_WhenInvitedAgain()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string first = await InviteByHandAsync(providerId);

        // Act
        string second = await InviteByHandAsync(providerId);

        // Assert
        await ShouldFailWith(await OpenAsync(first), HttpStatusCode.BadRequest, "Invitations.InvalidToken");
        (await ReadOpenedAsync(await OpenAsync(second))).Status.Should().Be(OpenedInvitationStatus.Active);
    }

    [Fact]
    public async Task Invite_ShouldLeaveOneWorkingLink_ForParallelRequests()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        await AdminTokenAsync();

        // Act
        string[] tokens = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => InviteByHandAsync(providerId)));

        // Assert
        HttpResponseMessage[] opened = await Task.WhenAll(tokens.Select(OpenAsync));
        opened.Should().ContainSingle(r => r.StatusCode == HttpStatusCode.OK);
        (await ListAsync(providerId)).Should().HaveCount(5)
            .And.ContainSingle(i => i.Status == InvitationStatus.Opened);
    }

    [Fact]
    public async Task Revoke_ShouldStopTheLink_AndFailTheSecondTime()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string token = await InviteByHandAsync(providerId);
        Guid invitationId = (await ListAsync(providerId)).Single().Id;

        // Act
        HttpResponseMessage first = await RevokeAsync(providerId, invitationId);
        HttpResponseMessage second = await RevokeAsync(providerId, invitationId);

        // Assert
        first.StatusCode.Should().Be(HttpStatusCode.NoContent);
        await ShouldFailWith(second, HttpStatusCode.Conflict, "Invitations.NotActive");
        await ShouldFailWith(await OpenAsync(token), HttpStatusCode.BadRequest, "Invitations.InvalidToken");
        ProviderInvitationResponse listed = (await ListAsync(providerId)).Single();
        listed.Status.Should().Be(InvitationStatus.Revoked);
        listed.OpenedAtUtc.Should().BeNull();
    }

    [Fact]
    public async Task Revoke_ShouldReturnConflict_WhenExpired()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        await InviteByHandAsync(providerId);
        await MoveBackAsync(providerId, TimeSpan.FromDays(8));

        // Act
        HttpResponseMessage response = await RevokeAsync(providerId, (await ListAsync(providerId)).Single().Id);

        // Assert
        await ShouldFailWith(response, HttpStatusCode.Conflict, "Invitations.NotActive");
    }

    [Fact]
    public async Task Revoke_ShouldReturnNotFound_ForAnotherProfilesInvitation_AndUnknownIds()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        Guid otherProviderId = await CreateProviderAsync();
        string token = await InviteByHandAsync(providerId);
        Guid invitationId = (await ListAsync(providerId)).Single().Id;

        // Act
        HttpResponseMessage throughOther = await RevokeAsync(otherProviderId, invitationId);
        HttpResponseMessage unknown = await RevokeAsync(providerId, Guid.CreateVersion7());
        HttpResponseMessage unknownProvider = await RevokeAsync(Guid.CreateVersion7(), invitationId);

        // Assert
        await ShouldFailWith(throughOther, HttpStatusCode.NotFound, "Invitations.NotFound");
        await ShouldFailWith(unknown, HttpStatusCode.NotFound, "Invitations.NotFound");
        await ShouldFailWith(unknownProvider, HttpStatusCode.NotFound, "Invitations.NotFound");
        (await OpenAsync(token)).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Open_ShouldRecordOnlyTheFirstOpening_AndReturnTheProfilesName()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string name = (await GetAsAdminAsync(providerId)).Name;
        string token = await InviteByHandAsync(providerId);

        // Act
        OpenInvitationResponse first = await ReadOpenedAsync(await OpenAsync(token));
        DateTime? openedFirst = (await ListAsync(providerId)).Single().OpenedAtUtc;
        await OpenAsync(token);

        // Assert
        ProviderInvitationResponse listed = (await ListAsync(providerId)).Single();
        first.ProviderName.Should().Be(name);
        first.Status.Should().Be(OpenedInvitationStatus.Active);
        first.ExpiresAtUtc.Should().Be(listed.ExpiresAtUtc);
        openedFirst.Should().NotBeNull();
        listed.OpenedAtUtc.Should().Be(openedFirst);
        listed.Status.Should().Be(InvitationStatus.Opened);
    }

    [Fact]
    public async Task Open_ShouldSayExpired_AndStillRecordIt()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string token = await InviteByHandAsync(providerId);
        await MoveBackAsync(providerId, TimeSpan.FromDays(8));

        // Act
        OpenInvitationResponse opened = await ReadOpenedAsync(await OpenAsync(token));

        // Assert
        opened.Status.Should().Be(OpenedInvitationStatus.Expired);
        opened.ProviderName.Should().NotBeEmpty();
        ProviderInvitationResponse listed = (await ListAsync(providerId)).Single();
        listed.Status.Should().Be(InvitationStatus.Expired);
        listed.OpenedAtUtc.Should().NotBeNull();
    }

    [Theory]
    [InlineData("unknown", "Invitations.InvalidToken")]
    [InlineData("%&/ š", "Invitations.InvalidToken")]
    [InlineData("", "General.Validation")]
    public async Task Open_ShouldFail_WhenTokenIsBad(string token, string errorCode)
    {
        // Act & Assert
        await ShouldFailWith(await OpenAsync(token), HttpStatusCode.BadRequest, errorCode);
    }

    [Fact]
    public async Task List_ShouldShowEveryInvitation_NewestFirst_WithItsStatus()
    {
        // Arrange: one that expired before it was replaced, one replaced while it worked, and the current one
        Guid providerId = await CreateProviderAsync();
        await InviteByHandAsync(providerId);
        await MoveBackAsync(providerId, TimeSpan.FromDays(8));
        await InviteByHandAsync(providerId);
        string address = UserRequests.NewEmail();
        await ReadInvitedAsync(await InviteAsync(providerId, address, "en"));

        // Act
        List<ProviderInvitationResponse> list = await ListAsync(providerId);

        // Assert
        list.Select(i => i.Status).Should().Equal(InvitationStatus.Sent, InvitationStatus.Revoked, InvitationStatus.Expired);
        list.Select(i => i.Email).Should().Equal(address, null, null);
        list[0].Language.Should().Be(Language.En);
        list[0].RevokedAtUtc.Should().BeNull();
        list[2].RevokedAtUtc.Should().NotBeNull();
    }

    [Fact]
    public async Task List_ShouldReturnNotFound_WhenProviderIsUnknown()
    {
        // Act
        HttpResponseMessage response = await SendAsync(
            HttpMethod.Get, $"admin/providers/{Guid.CreateVersion7()}/invitations", null, await AdminTokenAsync());

        // Assert
        await ShouldFailWith(response, HttpStatusCode.NotFound, "Providers.NotFound");
    }

    [Fact]
    public async Task AdminEndpoints_ShouldRejectOthers()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string path = $"admin/providers/{providerId}/invitations";
        LoggedInUser owner = await HttpClient.RegisterAndLoginAsync(Faker);
        Provider provider = await DbContext.Providers.SingleAsync(p => p.Id == providerId);
        provider.AddMember(owner.UserId, ProviderMemberRole.Owner, DateTime.UtcNow).IsSuccess.Should().BeTrue();
        await DbContext.SaveChangesAsync();
        string?[] tokens = [await ParentTokenAsync(), owner.AccessToken, null];

        foreach (string? token in tokens)
        {
            // Act
            HttpResponseMessage[] responses =
            [
                await SendAsync(HttpMethod.Post, path, new { language = "sr" }, token),
                await SendAsync(HttpMethod.Get, path, null, token),
                await SendAsync(HttpMethod.Post, $"{path}/{Guid.CreateVersion7()}/revoke", null, token)
            ];

            // Assert
            HttpStatusCode expected = token is null ? HttpStatusCode.Unauthorized : HttpStatusCode.Forbidden;
            responses.Should().OnlyContain(r => r.StatusCode == expected);
        }
    }

    [Fact]
    public async Task Token_ShouldNeverBeInTheOutbox_AndBeGoneOnceSent()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        await DbContext.OutboxMessages.ExecuteDeleteAsync();
        string address = UserRequests.NewEmail();
        await ReadInvitedAsync(await InviteAsync(providerId, address, "sr"));
        string token = TokenIn((await GetEmailAsync(address)).Body!);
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
        sent.Address.Should().Be(address);
        sent.Body.Should().Contain(token);
        sent.HtmlBody.Should().Contain(token);
        Notification logged = await GetEmailAsync(address);
        logged.SentAtUtc.Should().NotBeNull();
        logged.Body.Should().BeNull();
        logged.HtmlBody.Should().BeNull();
        OutboxMessage message = await DbContext.OutboxMessages.AsNoTracking().SingleAsync();
        message.Content.Should().Contain(logged.Id.ToString()).And.NotContain(token);
    }

    private async Task<HttpResponseMessage> InviteAsync(Guid providerId, string? email, string language) =>
        await SendAsync(
            HttpMethod.Post, $"admin/providers/{providerId}/invitations", new { email, language }, await AdminTokenAsync());

    private async Task<string> InviteByHandAsync(Guid providerId) =>
        TokenIn((await ReadInvitedAsync(await InviteAsync(providerId, null, "sr"))).Link!);

    private async Task<HttpResponseMessage> RevokeAsync(Guid providerId, Guid invitationId) =>
        await SendAsync(
            HttpMethod.Post, $"admin/providers/{providerId}/invitations/{invitationId}/revoke", null, await AdminTokenAsync());

    private Task<HttpResponseMessage> OpenAsync(string token) => HttpClient.PostAsJsonAsync("claim/open", new { token });

    private async Task<List<ProviderInvitationResponse>> ListAsync(Guid providerId)
    {
        HttpResponseMessage response = await SendAsync(
            HttpMethod.Get, $"admin/providers/{providerId}/invitations", null, await AdminTokenAsync());
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        return (await response.Content.ReadFromJsonAsync<List<ProviderInvitationResponse>>(JsonOptions))!;
    }

    private static async Task<InviteProviderOwnerResponse> ReadInvitedAsync(HttpResponseMessage response)
    {
        response.StatusCode.Should().Be(HttpStatusCode.Created);

        return (await response.Content.ReadFromJsonAsync<InviteProviderOwnerResponse>(JsonOptions))!;
    }

    private static async Task<OpenInvitationResponse> ReadOpenedAsync(HttpResponseMessage response)
    {
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        return (await response.Content.ReadFromJsonAsync<OpenInvitationResponse>(JsonOptions))!;
    }

    private Task<Notification> GetEmailAsync(string address) =>
        DbContext.Notifications.AsNoTracking().SingleAsync(n => n.Address == address);

    private Task<int> CountInvitationEmailsAsync() =>
        DbContext.Notifications.CountAsync(n => n.Type == NotificationType.ProviderInvitation);

    private Task<int> MoveBackAsync(Guid providerId, TimeSpan by) =>
        DbContext.ProviderInvitations.Where(i => i.ProviderId == providerId)
            .ExecuteUpdateAsync(s => s
                .SetProperty(i => i.CreatedAtUtc, i => i.CreatedAtUtc - by)
                .SetProperty(i => i.ExpiresAtUtc, i => i.ExpiresAtUtc - by));

    private static string TokenIn(string text) => TokenInLink().Match(text).Groups[1].Value;

    [GeneratedRegex(@"\?token=(\S+)")]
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
