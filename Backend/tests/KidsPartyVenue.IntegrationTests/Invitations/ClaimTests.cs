using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using AwesomeAssertions;
using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Invitations.ClaimProvider;
using KidsPartyVenue.Application.Invitations.ClaimWithNewAccount;
using KidsPartyVenue.Application.Invitations.GetProviderInvitations;
using KidsPartyVenue.Application.Invitations.InviteProviderOwner;
using KidsPartyVenue.Application.Invitations.OpenInvitation;
using KidsPartyVenue.Application.Providers.GetProviderForEditing;
using KidsPartyVenue.Application.Providers.GetPublicProvider;
using KidsPartyVenue.Application.Users.GetCurrentUser;
using KidsPartyVenue.Domain.Cities;
using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Infrastructure.Database;
using KidsPartyVenue.Infrastructure.Identity;
using KidsPartyVenue.IntegrationTests.Abstractions;
using KidsPartyVenue.IntegrationTests.Providers;
using KidsPartyVenue.IntegrationTests.Users;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Invitations;

public sealed partial class ClaimTests(IntegrationTestWebAppFactory factory) : ProviderEditorTestBase(factory)
{
    private const string Password = "password1";

    private readonly IntegrationTestWebAppFactory _factory = factory;

    [Fact]
    public async Task ClaimWithNewAccount_ShouldCreateAConfirmedOwner_WhenTheInvitationWasEmailed()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string address = UserRequests.NewEmail();
        string token = await InviteByEmailAsync(providerId, address);

        // Act: the other address is ignored
        HttpResponseMessage response = await ClaimWithNewAccountAsync(token, UserRequests.NewEmail(), "ru");

        // Assert
        (await ReadAsync<ClaimWithNewAccountResponse>(response)).Should().Be(new ClaimWithNewAccountResponse(providerId, address));
        string accessToken = await LoginAsync(address);
        CurrentUserResponse user = await GetUserAsync(accessToken);
        user.Email.Should().Be(address);
        user.EmailConfirmed.Should().BeTrue();
        user.FullName.Should().Be("Ana Anić");
        user.PreferredLanguage.Should().Be(Language.Ru);
        user.Roles.Should().BeEquivalentTo([Role.Parent, Role.ProviderMember]);
        (await CountConfirmationEmailsAsync(address)).Should().Be(0);

        Provider provider = await GetProviderAsync(providerId);
        provider.ClaimedAtUtc.Should().NotBeNull();
        provider.Status.Should().Be(ProviderStatus.Draft);
        ProviderMember member = provider.Members.Should().ContainSingle().Subject;
        member.UserId.Should().Be(user.Id);
        member.Role.Should().Be(ProviderMemberRole.Owner);
        await ShouldEditAsync(providerId, accessToken);
    }

    [Fact]
    public async Task ClaimWithNewAccount_ShouldSendTheConfirmationEmail_WhenInvitedByHand()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string token = await InviteByHandAsync(providerId);
        string address = UserRequests.NewEmail();

        // Act
        HttpResponseMessage withoutEmail = await ClaimWithNewAccountAsync(token, null);
        HttpResponseMessage withBlankEmail = await ClaimWithNewAccountAsync(token, " ");
        HttpResponseMessage response = await ClaimWithNewAccountAsync(token, address);

        // Assert
        await ShouldFailWith(withoutEmail, HttpStatusCode.BadRequest, "Invitations.EmailRequired");
        await ShouldFailWith(withBlankEmail, HttpStatusCode.BadRequest, "Invitations.EmailRequired");
        (await ReadAsync<ClaimWithNewAccountResponse>(response)).Email.Should().Be(address);
        CurrentUserResponse user = await GetUserAsync(await LoginAsync(address));
        user.EmailConfirmed.Should().BeFalse();
        user.PreferredLanguage.Should().Be(Language.Sr);
        (await CountConfirmationEmailsAsync(address)).Should().Be(1);
    }

    [Fact]
    public async Task ClaimWithNewAccount_ShouldReturnConflict_AndKeepTheLink_WhenTheAddressIsTaken()
    {
        // Arrange
        LoggedInUser existing = await HttpClient.RegisterAndLoginAsync(Faker);
        Guid providerId = await CreateProviderAsync();
        string token = await InviteByEmailAsync(providerId, existing.Request.Email.ToUpperInvariant());

        // Act
        HttpResponseMessage response = await ClaimWithNewAccountAsync(token, null);

        // Assert
        await ShouldFailWith(response, HttpStatusCode.Conflict, "Users.EmailTaken");
        await ShouldBeUnclaimedAsync(providerId);
        (await ClaimAsync(token, existing.AccessToken)).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task ClaimWithNewAccount_ShouldSaveNothing_WhenAStepFails()
    {
        // Arrange: the confirmation email is the last thing added, after the account and the role were written
        Guid providerId = await CreateProviderAsync();
        string token = await InviteByHandAsync(providerId);
        string address = UserRequests.NewEmail();
        await using WebApplicationFactory<Program> failingFactory = _factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
                services.AddScoped<INotificationRepository, ThrowingNotificationRepository>()));
        using HttpClient client = failingFactory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("http://localhost/api/")
        });

        // Act
        HttpResponseMessage failed = await client.PostAsJsonAsync("claim/register", NewAccount(token, address));

        // Assert
        failed.StatusCode.Should().Be(HttpStatusCode.InternalServerError);
        (await DbContext.Users.AnyAsync(u => u.Email == address)).Should().BeFalse();
        await ShouldBeUnclaimedAsync(providerId);
        (await ClaimWithNewAccountAsync(token, address)).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Claim_ShouldSaveNothing_WhenTheSaveFails()
    {
        // Arrange: the role is written before the save that fails
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        Guid providerId = await CreateProviderAsync();
        string token = await InviteByEmailAsync(providerId, user.Request.Email);
        await using WebApplicationFactory<Program> failingFactory = _factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services => services.AddScoped<IUnitOfWork, ThrowingUnitOfWork>()));
        using HttpClient client = failingFactory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("http://localhost/api/")
        });
        // That host signs tokens with its own key, so the user logs in there
        LoginResponse login = await ReadAsync<LoginResponse>(await client.LoginAsync(user.Request.Email, user.Request.Password));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", login.AccessToken);

        // Act
        HttpResponseMessage failed = await client.PostAsJsonAsync("claim", new { token });

        // Assert
        failed.StatusCode.Should().Be(HttpStatusCode.InternalServerError);
        await ShouldBeUnclaimedAsync(providerId);
        CurrentUserResponse current = await GetUserAsync(user.AccessToken);
        current.Roles.Should().BeEquivalentTo([Role.Parent]);
        current.EmailConfirmed.Should().BeFalse();
        (await ClaimAsync(token, user.AccessToken)).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Claim_ShouldGiveAccessAtOnce_AndConfirmTheInvitedAddress()
    {
        // Arrange: a denied request caches the user's empty memberships
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker, preferredLanguage: "en");
        Guid providerId = await CreateProviderAsync();
        string token = await InviteByEmailAsync(providerId, user.Request.Email.ToUpperInvariant());
        (await SendAsync(HttpMethod.Get, $"providers/{providerId}", null, user.AccessToken))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden);

        // Act
        HttpResponseMessage response = await ClaimAsync(token, user.AccessToken);

        // Assert
        (await ReadAsync<ClaimProviderResponse>(response)).ProviderId.Should().Be(providerId);
        await ShouldEditAsync(providerId, user.AccessToken);
        CurrentUserResponse current = await GetUserAsync(user.AccessToken);
        current.EmailConfirmed.Should().BeTrue();
        current.FullName.Should().Be(user.Request.FullName);
        current.PreferredLanguage.Should().Be(Language.En);
        current.Roles.Should().BeEquivalentTo([Role.Parent, Role.ProviderMember]);
        (await GetProviderAsync(providerId)).Members.Should().ContainSingle().Which.UserId.Should().Be(user.UserId);
    }

    [Fact]
    public async Task Claim_ShouldNotConfirmTheEmail_ForAnotherAddress_OrAnInvitationByHand()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        Guid emailed = await CreateProviderAsync();
        Guid byHand = await CreateProviderAsync();
        string emailedToken = await InviteByEmailAsync(emailed, UserRequests.NewEmail());
        string byHandToken = await InviteByHandAsync(byHand);

        // Act
        HttpResponseMessage first = await ClaimAsync(emailedToken, user.AccessToken);
        HttpResponseMessage second = await ClaimAsync(byHandToken, user.AccessToken);

        // Assert: one account can own both
        first.StatusCode.Should().Be(HttpStatusCode.OK);
        second.StatusCode.Should().Be(HttpStatusCode.OK);
        (await GetUserAsync(user.AccessToken)).EmailConfirmed.Should().BeFalse();
        await ShouldEditAsync(emailed, user.AccessToken);
        await ShouldEditAsync(byHand, user.AccessToken);
    }

    [Fact]
    public async Task Claim_ShouldRejectAnonymousUsersAndAdmins()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string token = await InviteByHandAsync(providerId);

        // Act
        HttpResponseMessage anonymous = await ClaimAsync(token, null);
        HttpResponseMessage admin = await ClaimAsync(token, await AdminTokenAsync());

        // Assert
        anonymous.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        admin.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        await ShouldBeUnclaimedAsync(providerId);
    }

    [Fact]
    public async Task BothClaims_ShouldRejectEveryBadLink()
    {
        // Arrange
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        Guid replacedId = await CreateProviderAsync();
        string replaced = await InviteByHandAsync(replacedId);
        await InviteByHandAsync(replacedId);
        Guid revokedId = await CreateProviderAsync();
        string revoked = await InviteByHandAsync(revokedId);
        await RevokeAsync(revokedId);
        Guid expiredId = await CreateProviderAsync();
        string expired = await InviteByHandAsync(expiredId);
        await MoveBackAsync(expiredId, TimeSpan.FromDays(8));
        string used = await InviteByHandAsync(await CreateProviderAsync());
        (await ClaimAsync(used, user.AccessToken)).StatusCode.Should().Be(HttpStatusCode.OK);
        (string Token, HttpStatusCode StatusCode, string ErrorCode)[] cases =
        [
            ("", HttpStatusCode.BadRequest, "General.Validation"),
            ("unknown", HttpStatusCode.BadRequest, "Invitations.InvalidToken"),
            (replaced, HttpStatusCode.BadRequest, "Invitations.InvalidToken"),
            (revoked, HttpStatusCode.BadRequest, "Invitations.InvalidToken"),
            (expired, HttpStatusCode.Conflict, "Invitations.Expired"),
            (used, HttpStatusCode.Conflict, "Providers.AlreadyClaimed")
        ];

        foreach ((string token, HttpStatusCode statusCode, string errorCode) in cases)
        {
            // Act & Assert
            string address = UserRequests.NewEmail();
            await ShouldFailWith(await ClaimAsync(token, user.AccessToken), statusCode, errorCode);
            await ShouldFailWith(await ClaimWithNewAccountAsync(token, address), statusCode, errorCode);
            (await DbContext.Users.AnyAsync(u => u.Email == address)).Should().BeFalse();
        }

        await ShouldBeUnclaimedAsync(replacedId);
        await ShouldBeUnclaimedAsync(revokedId);
        await ShouldBeUnclaimedAsync(expiredId);
    }

    [Fact]
    public async Task Claim_ShouldHaveOneWinner_ForParallelRequests()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string token = await InviteByHandAsync(providerId);
        string[] addresses = Enumerable.Range(0, 5).Select(_ => UserRequests.NewEmail()).ToArray();

        // Act
        HttpResponseMessage[] responses = await Task.WhenAll(addresses.Select(a => ClaimWithNewAccountAsync(token, a)));

        // Assert
        responses.Should().ContainSingle(r => r.StatusCode == HttpStatusCode.OK);
        foreach (HttpResponseMessage response in responses.Where(r => r.StatusCode != HttpStatusCode.OK))
        {
            await ShouldFailWith(response, HttpStatusCode.Conflict, "Providers.AlreadyClaimed");
        }

        (await GetProviderAsync(providerId)).Members.Should().ContainSingle();
        (await DbContext.Users.CountAsync(u => addresses.Contains(u.Email))).Should().Be(1);
    }

    [Fact]
    public async Task Claim_ShouldSeeARevokeThatWasSavedWhileItWaited()
    {
        // Arrange: the test holds the lock that inviting and revoking take
        Guid providerId = await CreateProviderAsync();
        string token = await InviteByHandAsync(providerId);
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        await using IDbContextTransaction transaction = await DbContext.Database.BeginTransactionAsync();
        await DbContext.Database.ExecuteSqlAsync($"SELECT 1 FROM providers WHERE id = {providerId} FOR NO KEY UPDATE");

        // Act
        Task<HttpResponseMessage> claim = ClaimAsync(token, user.AccessToken);
        await WaitUntilBlockedAsync(claim);
        await DbContext.ProviderInvitations.Where(i => i.ProviderId == providerId)
            .ExecuteUpdateAsync(s => s.SetProperty(i => i.RevokedAtUtc, DateTime.UtcNow));
        await transaction.CommitAsync();

        // Assert
        await ShouldFailWith(await claim, HttpStatusCode.BadRequest, "Invitations.InvalidToken");
        await ShouldBeUnclaimedAsync(providerId);
    }

    [Fact]
    public async Task Invite_ShouldSeeAClaimThatWasSavedWhileItWaited()
    {
        // Arrange: the test holds the lock that a claim takes
        Guid providerId = await CreateProviderAsync();
        string adminToken = await AdminTokenAsync();
        await using IDbContextTransaction transaction = await DbContext.Database.BeginTransactionAsync();
        await DbContext.Database.ExecuteSqlAsync($"SELECT 1 FROM providers WHERE id = {providerId} FOR NO KEY UPDATE");

        // Act
        Task<HttpResponseMessage> invite = SendAsync(
            HttpMethod.Post, $"admin/providers/{providerId}/invitations", new { language = "sr" }, adminToken);
        await WaitUntilBlockedAsync(invite);
        await DbContext.Providers.Where(p => p.Id == providerId)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.ClaimedAtUtc, DateTime.UtcNow));
        await transaction.CommitAsync();

        // Assert
        await ShouldFailWith(await invite, HttpStatusCode.Conflict, "Providers.AlreadyClaimed");
        (await ListAsync(providerId)).Should().BeEmpty();
    }

    [Fact]
    public async Task Claim_ShouldShowOnTheCachedPublicPage_AndKeepTheStatus()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        await DbContext.Providers.Where(p => p.Id == providerId)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.Status, ProviderStatus.Published));
        string slug = (await GetAsAdminAsync(providerId)).Slug;
        string token = await InviteByHandAsync(providerId);
        bool before = await IsClaimedOnPublicPageAsync(slug);

        // Act
        (await ClaimAsync(token, await ParentTokenAsync())).StatusCode.Should().Be(HttpStatusCode.OK);

        // Assert
        before.Should().BeFalse();
        (await IsClaimedOnPublicPageAsync(slug)).Should().BeTrue();
        (await GetProviderAsync(providerId)).Status.Should().Be(ProviderStatus.Published);
    }

    [Theory]
    [InlineData("sr")]
    [InlineData("ru")]
    public async Task Open_ShouldReturnTheProfileAndTheInvitedAddress_WhileTheLinkWorks(string language)
    {
        // Arrange
        LoggedInUser existing = await HttpClient.RegisterAndLoginAsync(Faker);
        Guid providerId = await CreateProviderAsync();
        await AddOfferingAsync(providerId);
        await AddPhotosAsync(providerId, count: 2);
        ProviderForEditingResponse provider = await GetAsAdminAsync(providerId);
        City city = await DbContext.Cities.AsNoTracking().SingleAsync(c => c.Id == provider.CityId);
        District district = await DbContext.Districts.AsNoTracking().SingleAsync(d => d.Id == provider.DistrictId);
        Language expectedLanguage = LanguageCodes.FromCode(language);

        // Act
        OpenInvitationResponse withAccount = await OpenAsync(
            await InviteByEmailAsync(providerId, existing.Request.Email), language);
        string newAddress = UserRequests.NewEmail();
        OpenInvitationResponse withoutAccount = await OpenAsync(await InviteByEmailAsync(providerId, newAddress), language);
        OpenInvitationResponse byHand = await OpenAsync(await InviteByHandAsync(providerId), language);

        // Assert
        withAccount.Email.Should().Be(existing.Request.Email);
        withAccount.EmailHasAccount.Should().BeTrue();
        withoutAccount.Email.Should().Be(newAddress);
        withoutAccount.EmailHasAccount.Should().BeFalse();
        byHand.Email.Should().BeNull();
        byHand.EmailHasAccount.Should().BeFalse();
        byHand.Profile.Should().Be(new InvitedProfileResponse
        {
            Address = provider.Address,
            CityName = city.Name.Get(expectedLanguage),
            DistrictName = district.Name.Get(expectedLanguage),
            MaxChildren = null,
            OfferingCount = 1,
            CoverUrl = provider.Media[0].Url800,
            PhotoCount = 2
        });
    }

    [Fact]
    public async Task Open_ShouldReturnNoCover_WhenThereAreNoPhotos()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();

        // Act
        OpenInvitationResponse opened = await OpenAsync(await InviteByHandAsync(providerId), "sr");

        // Assert
        opened.Profile!.CoverUrl.Should().BeNull();
        opened.Profile.PhotoCount.Should().Be(0);
    }

    [Fact]
    public async Task Open_ShouldReturnOnlyTheName_WhenTheLinkExpired()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string token = await InviteByEmailAsync(providerId, UserRequests.NewEmail());
        await MoveBackAsync(providerId, TimeSpan.FromDays(8));

        // Act
        OpenInvitationResponse opened = await OpenAsync(token);

        // Assert
        opened.Status.Should().Be(OpenedInvitationStatus.Expired);
        opened.ProviderName.Should().NotBeEmpty();
        opened.Email.Should().BeNull();
        opened.Profile.Should().BeNull();
    }

    [Fact]
    public async Task Claim_ShouldShowAsClaimed_AlsoAfterTheExpiry_AndNotBeRevocable()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string address = UserRequests.NewEmail();
        string token = await InviteByEmailAsync(providerId, address);
        (await ClaimWithNewAccountAsync(token, null)).StatusCode.Should().Be(HttpStatusCode.OK);
        await MoveBackAsync(providerId, TimeSpan.FromDays(8));

        // Act
        OpenInvitationResponse opened = await OpenAsync(token);
        HttpResponseMessage revoked = await RevokeAsync(providerId);

        // Assert
        opened.Status.Should().Be(OpenedInvitationStatus.Claimed);
        opened.ProviderName.Should().NotBeEmpty();
        opened.Email.Should().BeNull();
        opened.EmailHasAccount.Should().BeFalse();
        opened.Profile.Should().BeNull();
        await ShouldFailWith(revoked, HttpStatusCode.Conflict, "Invitations.NotActive");
        ProviderInvitationResponse listed = (await ListAsync(providerId)).Single();
        listed.Status.Should().Be(InvitationStatus.Claimed);
        listed.ClaimedAtUtc.Should().NotBeNull();
        listed.OpenedAtUtc.Should().NotBeNull();
        listed.RevokedAtUtc.Should().BeNull();
    }

    [Fact]
    public async Task Claim_ShouldKeepTheTokenOutOfTheOutbox()
    {
        // Arrange
        string token = await InviteByHandAsync(await CreateProviderAsync());

        // Act
        (await ClaimWithNewAccountAsync(token, UserRequests.NewEmail())).StatusCode.Should().Be(HttpStatusCode.OK);

        // Assert
        (await DbContext.OutboxMessages.AsNoTracking().Select(m => m.Content).ToListAsync())
            .Should().NotBeEmpty().And.NotContain(c => c.Contains(token));
    }

    private static object NewAccount(string token, string? email, string? preferredLanguage = null) =>
        new { token, fullName = "Ana Anić", password = Password, email, preferredLanguage };

    private Task<HttpResponseMessage> ClaimWithNewAccountAsync(string token, string? email, string? preferredLanguage = null) =>
        HttpClient.PostAsJsonAsync("claim/register", NewAccount(token, email, preferredLanguage));

    private Task<HttpResponseMessage> ClaimAsync(string token, string? accessToken) =>
        SendAsync(HttpMethod.Post, "claim", new { token }, accessToken);

    private async Task<string> InviteByHandAsync(Guid providerId) =>
        TokenIn((await InviteAsync(providerId, null)).Link!);

    private async Task<string> InviteByEmailAsync(Guid providerId, string address)
    {
        InviteProviderOwnerResponse invited = await InviteAsync(providerId, address);
        invited.Link.Should().BeNull();
        Notification email = await DbContext.Notifications.AsNoTracking()
            .SingleAsync(n => n.Address == address && n.Type == NotificationType.ProviderInvitation);

        return TokenIn(email.Body!);
    }

    private async Task<InviteProviderOwnerResponse> InviteAsync(Guid providerId, string? email)
    {
        HttpResponseMessage response = await SendAsync(
            HttpMethod.Post, $"admin/providers/{providerId}/invitations", new { email, language = "sr" }, await AdminTokenAsync());
        response.StatusCode.Should().Be(HttpStatusCode.Created);

        return (await response.Content.ReadFromJsonAsync<InviteProviderOwnerResponse>(JsonOptions))!;
    }

    private async Task<HttpResponseMessage> RevokeAsync(Guid providerId)
    {
        Guid invitationId = (await ListAsync(providerId)).Single().Id;

        return await SendAsync(
            HttpMethod.Post, $"admin/providers/{providerId}/invitations/{invitationId}/revoke", null, await AdminTokenAsync());
    }

    private async Task<List<ProviderInvitationResponse>> ListAsync(Guid providerId) =>
        await ReadAsync<List<ProviderInvitationResponse>>(await SendAsync(
            HttpMethod.Get, $"admin/providers/{providerId}/invitations", null, await AdminTokenAsync()));

    private async Task<OpenInvitationResponse> OpenAsync(string token, string language = "sr")
    {
        var message = new HttpRequestMessage(HttpMethod.Post, "claim/open") { Content = JsonContent.Create(new { token }) };
        message.Headers.TryAddWithoutValidation("Accept-Language", language);

        return await ReadAsync<OpenInvitationResponse>(await HttpClient.SendAsync(message));
    }

    private async Task<string> LoginAsync(string email) =>
        (await ReadAsync<LoginResponse>(await HttpClient.LoginAsync(email, Password))).AccessToken;

    private async Task<CurrentUserResponse> GetUserAsync(string accessToken) =>
        await ReadAsync<CurrentUserResponse>(await HttpClient.GetCurrentUserAsync(accessToken));

    private async Task<bool> IsClaimedOnPublicPageAsync(string slug) =>
        (await ReadAsync<PublicProviderResponse>(await HttpClient.GetAsync($"providers/{slug}"))).IsClaimed;

    private static async Task<T> ReadAsync<T>(HttpResponseMessage response)
    {
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        return (await response.Content.ReadFromJsonAsync<T>(JsonOptions))!;
    }

    private async Task ShouldEditAsync(Guid providerId, string accessToken)
    {
        ProviderForEditingResponse current = await ReadAsync<ProviderForEditingResponse>(
            await SendAsync(HttpMethod.Get, $"providers/{providerId}", null, accessToken));
        List<Guid> amenityIds = await GetAmenityIdsAsync(1);
        await ReadVersionAsync(await SendAsync(
            HttpMethod.Put, $"providers/{providerId}/amenities", new { amenityIds, current.Version }, accessToken));
    }

    private async Task ShouldBeUnclaimedAsync(Guid providerId)
    {
        Provider provider = await GetProviderAsync(providerId);
        provider.ClaimedAtUtc.Should().BeNull();
        provider.Members.Should().BeEmpty();
        (await DbContext.ProviderInvitations.AnyAsync(i => i.ProviderId == providerId && i.ClaimedAtUtc != null))
            .Should().BeFalse();
    }

    private Task<Provider> GetProviderAsync(Guid providerId) =>
        DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == providerId);

    private Task<int> CountConfirmationEmailsAsync(string address) =>
        DbContext.Notifications.CountAsync(n => n.Address == address && n.Type == NotificationType.EmailConfirmation);

    private Task<int> MoveBackAsync(Guid providerId, TimeSpan by) =>
        DbContext.ProviderInvitations.Where(i => i.ProviderId == providerId)
            .ExecuteUpdateAsync(s => s
                .SetProperty(i => i.CreatedAtUtc, i => i.CreatedAtUtc - by)
                .SetProperty(i => i.ExpiresAtUtc, i => i.ExpiresAtUtc - by));

    private static string TokenIn(string text) => TokenInLink().Match(text).Groups[1].Value;

    [GeneratedRegex(@"\?token=(\S+)")]
    private static partial Regex TokenInLink();

    private sealed class ThrowingUnitOfWork(KidsPartyVenueDbContext context) : IUnitOfWork
    {
        public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default) =>
            throw new InvalidOperationException("Simulated save failure");

        public Task<ITransaction> BeginTransactionAsync(CancellationToken cancellationToken = default) =>
            context.BeginTransactionAsync(cancellationToken);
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
