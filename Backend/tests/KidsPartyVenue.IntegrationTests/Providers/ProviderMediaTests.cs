using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using AwesomeAssertions;
using ImageMagick;
using KidsPartyVenue.API.Extensions;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers;
using KidsPartyVenue.Application.Providers.GetProviderForEditing;
using KidsPartyVenue.Application.Providers.GetPublicProvider;
using KidsPartyVenue.Application.Providers.UploadProviderMedia;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Cities;
using KidsPartyVenue.Domain.Media;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Infrastructure.Auditing;
using KidsPartyVenue.Infrastructure.Outbox;
using KidsPartyVenue.Infrastructure.Storage;
using KidsPartyVenue.IntegrationTests.Abstractions;
using KidsPartyVenue.IntegrationTests.Users;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Providers;

public sealed class ProviderMediaTests(IntegrationTestWebAppFactory factory) : ProviderEditorTestBase(factory)
{
    private const string BadRequestCode = "General.BadRequest";

    private static readonly byte[] Photo = CreatePhoto();

    private readonly IntegrationTestWebAppFactory _factory = factory;

    [Fact]
    public async Task Upload_ShouldStoreThreeFilesAndListThePhoto()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();

        // Act
        HttpResponseMessage response = await UploadAsync(providerId, Photo, await AdminTokenAsync());

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        response.Headers.Location!.ToString().Should().Be($"/providers/{providerId}");
        UploadProviderMediaResponse uploaded = await ReadUploadAsync(response);
        uploaded.Media.IsPending.Should().BeFalse();
        uploaded.Media.Caption.Should().BeNull();
        (uploaded.Media.Width, uploaded.Media.Height).Should().Be((1000, 750));
        uploaded.Media.Url800.Should().EndWith($"/providers/{providerId}/{uploaded.Media.Id}/800.webp");
        foreach ((string url, uint width) in new[] { (uploaded.Media.Url400, 400u), (uploaded.Media.Url800, 800u), (uploaded.Media.Url1600, 1000u) })
        {
            using var image = new MagickImage(await (await GetFileAsync(url)).Content.ReadAsByteArrayAsync());
            image.Width.Should().Be(width);
        }

        ProviderForEditingResponse provider = await GetAsAdminAsync(providerId);
        provider.Version.Should().Be(uploaded.Version);
        provider.Media.Should().Equal(uploaded.Media);
    }

    [Fact]
    public async Task Upload_ShouldReturnBadRequest_WhenFileIsNotAPhoto()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();

        // Act
        HttpResponseMessage response = await UploadAsync(providerId, "not a photo"u8.ToArray(), await AdminTokenAsync());

        // Assert
        await ShouldFailWith(response, HttpStatusCode.BadRequest, MediaErrors.UnsupportedFormat.Code);
        (await GetAsAdminAsync(providerId)).Media.Should().BeEmpty();
    }

    [Fact]
    public async Task Upload_ShouldReturnBadRequest_WhenFileIsSlightlyTooLarge()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();

        // Act
        HttpResponseMessage response = await UploadAsync(providerId, new byte[PhotoLimits.MaxFileSizeInBytes + 1], await AdminTokenAsync());

        // Assert
        await ShouldFailWith(response, HttpStatusCode.BadRequest, MediaErrors.FileTooLarge.Code);
    }

    [Fact]
    public async Task Upload_ShouldReturnContentTooLarge_WhenRequestIsOverTheLimit()
    {
        // Arrange: the test server has no size limit, so this one needs Kestrel
        await using WebApplicationFactory<Program> kestrelFactory = _factory.WithWebHostBuilder(_ => { });
        kestrelFactory.UseKestrel(0);
        kestrelFactory.StartServer();
        using HttpClient client = kestrelFactory.CreateClient();
        client.BaseAddress = new Uri(client.BaseAddress!, "/api/");
        // Kestrel answers before the body is sent; without this the client would only see a closed connection
        client.DefaultRequestHeaders.ExpectContinue = true;
        Guid providerId = await CreateProviderAsync();
        // This host signs its own tokens, but the admin in the database has the first host's password
        IConfiguration configuration = _factory.Services.GetRequiredService<IConfiguration>();
        HttpResponseMessage login = await client.LoginAsync(configuration["Seed:AdminEmail"]!, configuration["Seed:AdminPassword"]!);
        string token = (await login.Content.ReadFromJsonAsync<LoginResponse>())!.AccessToken;

        // Act
        HttpResponseMessage response = await UploadAsync(
            providerId, new byte[PhotoLimits.MaxFileSizeInBytes + 1024 * 1024], token, client);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.RequestEntityTooLarge);
        (await GetAsAdminAsync(providerId)).Media.Should().BeEmpty();
    }

    [Fact]
    public async Task Upload_ShouldReturnBadRequest_WhenFileIsMissing()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        using var form = new MultipartFormDataContent { { new StringContent("text"), "other" } };

        // Act
        HttpResponseMessage response = await PostFormAsync(HttpClient, providerId, form, await AdminTokenAsync());

        // Assert
        await ShouldFailWith(response, HttpStatusCode.BadRequest, BadRequestCode);
    }

    [Fact]
    public async Task Upload_ShouldKeepEveryPhoto_WhenSeveralAreSentAtOnce()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string token = await AdminTokenAsync();

        // Act
        HttpResponseMessage[] responses = await Task.WhenAll(
            Enumerable.Range(0, 5).Select(_ => UploadAsync(providerId, Photo, token)));

        // Assert
        responses.Should().OnlyContain(r => r.StatusCode == HttpStatusCode.Created);
        (await GetAsAdminAsync(providerId)).Media.Should().HaveCount(5);
        List<int> positions = await DbContext.Set<ProviderMedia>().AsNoTracking()
            .Where(m => m.ProviderId == providerId).OrderBy(m => m.Position).Select(m => m.Position).ToListAsync();
        positions.Should().Equal(0, 1, 2, 3, 4);
    }

    [Fact]
    public async Task Upload_ShouldLetOneIn_WhenTwoRaceForTheLastPlace()
    {
        // Arrange: both pass the early check, then wait for the row the test has locked
        Guid providerId = await CreateProviderAsync();
        await AddPhotosAsync(providerId, ProviderMedia.MaxCount - 1);
        string token = await AdminTokenAsync();
        await using IDbContextTransaction transaction = await DbContext.Database.BeginTransactionAsync();
        await DbContext.Database.ExecuteSqlAsync($"SELECT 1 FROM providers WHERE id = {providerId} FOR UPDATE");

        // Act
        Task<HttpResponseMessage>[] uploads = [UploadAsync(providerId, Photo, token), UploadAsync(providerId, Photo, token)];
        await WaitUntilBothAreBlockedAsync();
        await transaction.CommitAsync();
        HttpResponseMessage[] responses = await Task.WhenAll(uploads);

        // Assert
        responses.Should().ContainSingle(r => r.StatusCode == HttpStatusCode.Created);
        await ShouldFailWith(
            responses.Single(r => r.StatusCode != HttpStatusCode.Created), HttpStatusCode.BadRequest, ProviderErrors.TooManyMedia.Code);
        (await GetAsAdminAsync(providerId)).Media.Should().HaveCount(ProviderMedia.MaxCount);
        FilesOf(providerId).Should().HaveCount(3, "the files of the refused photo are deleted");
    }

    [Fact]
    public async Task Upload_ShouldWaitForAdmin_WhenOwnerAddsToPublishedProfile()
    {
        // Arrange
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        (await GetPageAsync(before.Slug)).Media.Should().HaveCount(3);

        // Act
        UploadProviderMediaResponse uploaded = await ReadUploadAsync(await UploadAsync(providerId, Photo, owner.AccessToken));

        // Assert
        uploaded.Media.IsPending.Should().BeTrue();
        ProviderForEditingResponse waiting = await GetAsAdminAsync(providerId);
        waiting.Media.Select(m => m.IsPending).Should().Equal(false, false, false, true);
        waiting.PendingChanges.Should().NotBeNull();
        waiting.PendingChanges!.Name.Should().BeNull();
        waiting.PendingChanges.DescriptionChanged.Should().BeFalse();
        (await GetPageAsync(before.Slug)).Media.Select(m => m.Id).Should().Equal(before.Media.Select(m => m.Id));

        // Act: returned, it still waits; a new photo sends both to the admin again
        await ReadVersionAsync(await AdminActionAsync(providerId, "return-changes", new { comment = "Slika je mutna", waiting.Version }));
        ProviderForEditingResponse returned = await GetAsAdminAsync(providerId);
        uint version = (await ReadUploadAsync(await UploadAsync(providerId, Photo, owner.AccessToken))).Version;
        ProviderForEditingResponse resubmitted = await GetAsAdminAsync(providerId);
        await ReadVersionAsync(await AdminActionAsync(providerId, "approve-changes", new { version }));

        // Assert
        returned.Media[3].IsPending.Should().BeTrue();
        returned.PendingChanges!.ReturnComment.Should().Be("Slika je mutna");
        resubmitted.PendingChanges!.ReturnComment.Should().BeNull();
        ProviderForEditingResponse approved = await GetAsAdminAsync(providerId);
        approved.PendingChanges.Should().BeNull();
        approved.Media.Should().HaveCount(5).And.OnlyContain(m => !m.IsPending);
        (await GetPageAsync(before.Slug)).Media.Select(m => m.Id).Should().Equal(approved.Media.Select(m => m.Id));
    }

    [Fact]
    public async Task Upload_ShouldGoLive_WhenAdminAddsToPublishedProfile()
    {
        // Arrange
        (Guid providerId, _) = await PublishedProviderAsync();
        string slug = (await GetAsAdminAsync(providerId)).Slug;
        (await GetPageAsync(slug)).Media.Should().HaveCount(3);

        // Act
        UploadProviderMediaResponse uploaded = await ReadUploadAsync(await UploadAsync(providerId, Photo, await AdminTokenAsync()));

        // Assert
        uploaded.Media.IsPending.Should().BeFalse();
        (await GetPageAsync(slug)).Media.Last().Url800.Should().Be(uploaded.Media.Url800);
    }

    [Fact]
    public async Task ApproveChanges_ShouldReturnConflict_WhenPhotoWasAddedAfterTheAdminLooked()
    {
        // Arrange
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        await ReadUploadAsync(await UploadAsync(providerId, Photo, owner.AccessToken));
        uint seen = (await GetAsAdminAsync(providerId)).Version;
        await ReadUploadAsync(await UploadAsync(providerId, Photo, owner.AccessToken));

        // Act
        HttpResponseMessage response = await AdminActionAsync(providerId, "approve-changes", new { version = seen });

        // Assert
        await ShouldFailWith(response, HttpStatusCode.Conflict, ProviderErrors.ConcurrencyConflict.Code);
    }

    [Fact]
    public async Task Delete_ShouldRemoveThePhotoAtOnce_AndItsFilesThroughTheOutbox()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string token = await AdminTokenAsync();
        EditorMediaResponse first = (await ReadUploadAsync(await UploadAsync(providerId, Photo, token))).Media;
        EditorMediaResponse second = (await ReadUploadAsync(await UploadAsync(providerId, Photo, token))).Media;
        await DbContext.OutboxMessages.ExecuteDeleteAsync();

        // Act
        uint version = await ReadVersionAsync(await DeleteAsync(providerId, first.Id, token));
        List<string> filesBefore = FilesOf(providerId);
        await _factory.Services.GetRequiredService<OutboxProcessor>().ProcessDueMessagesAsync(CancellationToken.None);

        // Assert
        ProviderForEditingResponse provider = await GetAsAdminAsync(providerId);
        provider.Version.Should().Be(version);
        provider.Media.Should().Equal(second);
        (await DbContext.Set<ProviderMedia>().AsNoTracking().SingleAsync(m => m.Id == second.Id)).Position.Should().Be(0);
        filesBefore.Should().HaveCount(6);
        FilesOf(providerId).Should().HaveCount(3).And.OnlyContain(path => path.Contains(second.Id.ToString()));

        // Act: a retry finds nothing left to delete
        using IServiceScope scope = _factory.Services.CreateScope();
        IDomainEventHandler<ProviderMediaRemovedDomainEvent> handler =
            scope.ServiceProvider.GetRequiredService<IDomainEventHandler<ProviderMediaRemovedDomainEvent>>();
        Func<Task> retry = () => handler.Handle(
            new ProviderMediaRemovedDomainEvent(providerId, first.Id, DateTime.UtcNow), CancellationToken.None);

        // Assert
        await retry.Should().NotThrowAsync();
        FilesOf(providerId).Should().HaveCount(3);
    }

    [Fact]
    public async Task Delete_ShouldTakePublicPhotoOffThePage_WithoutTheAdmin()
    {
        // Arrange
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        (await GetPageAsync(before.Slug)).Media.Should().HaveCount(3);

        // Act
        await ReadVersionAsync(await DeleteAsync(providerId, before.Media[0].Id, owner.AccessToken));

        // Assert
        (await GetPageAsync(before.Slug)).Media.Select(m => m.Id).Should().Equal(before.Media[1].Id, before.Media[2].Id);
        (await GetAsAdminAsync(providerId)).PendingChanges.Should().BeNull();
    }

    [Fact]
    public async Task Update_ShouldSetOrderAndCaptions_OnThePublicPage()
    {
        // Arrange
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        (await GetPageAsync(before.Slug)).Media.Should().HaveCount(3);

        // Act
        uint version = await ReadVersionAsync(await UpdateAsync(
            providerId,
            [(before.Media[2].Id, "  Velika sala "), (before.Media[0].Id, null), (before.Media[1].Id, " ")],
            before.Version, owner.AccessToken));

        // Assert
        (Guid, string?)[] expected = [(before.Media[2].Id, "Velika sala"), (before.Media[0].Id, null), (before.Media[1].Id, null)];
        ProviderForEditingResponse after = await GetAsAdminAsync(providerId);
        after.Version.Should().Be(version);
        after.Media.Select(m => (m.Id, m.Caption)).Should().Equal(expected);
        after.PendingChanges.Should().BeNull();
        (await GetPageAsync(before.Slug)).Media.Select(m => (m.Id, m.Caption)).Should().Equal(expected);
    }

    [Fact]
    public async Task Update_ShouldFail_WhenRequestIsNotValid()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        uint stale = (await GetAsAdminAsync(providerId)).Version;
        uint version = await AddPhotosAsync(providerId, count: 2);
        string token = await AdminTokenAsync();
        List<Guid> ids = (await GetAsAdminAsync(providerId)).Media.Select(m => m.Id).ToList();

        // Act
        HttpResponseMessage withStaleVersion = await UpdateAsync(providerId, [(ids[0], null), (ids[1], null)], stale, token);
        HttpResponseMessage withMissingPhoto = await UpdateAsync(providerId, [(ids[0], null)], version, token);
        HttpResponseMessage withLongCaption = await UpdateAsync(
            providerId, [(ids[0], new string('a', ProviderMedia.CaptionMaxLength + 1)), (ids[1], null)], version, token);
        HttpResponseMessage withoutList = await PutAsAdminAsync(providerId, "media", new { media = (object?)null, version });

        // Assert
        await ShouldFailWith(withStaleVersion, HttpStatusCode.Conflict, ProviderErrors.ConcurrencyConflict.Code);
        await ShouldFailWith(withMissingPhoto, HttpStatusCode.Conflict, ProviderErrors.MediaMismatch.Code);
        await ShouldFailWith(withLongCaption, HttpStatusCode.BadRequest, ProviderErrors.MediaCaptionTooLong.Code);
        withoutList.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Theory]
    [InlineData("update")]
    [InlineData("approve-changes")]
    public async Task Changes_ShouldNotDeadlock_WhenAPhotoIsDeletedAtTheSameTime(string action)
    {
        // Arrange: the test does what a delete does, first the provider's row and then the photos
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        await ReadUploadAsync(await UploadAsync(providerId, Photo, owner.AccessToken));
        ProviderForEditingResponse current = await GetAsAdminAsync(providerId);
        (Guid, string?)[] reversed = [.. Enumerable.Reverse(current.Media).Select(m => (m.Id, m.Caption))];
        await using IDbContextTransaction transaction = await DbContext.Database.BeginTransactionAsync();
        await DbContext.Database.ExecuteSqlAsync($"SELECT 1 FROM providers WHERE id = {providerId} FOR NO KEY UPDATE");

        // Act
        Task<HttpResponseMessage> request = action == "update"
            ? UpdateAsync(providerId, reversed, current.Version, owner.AccessToken)
            : AdminActionAsync(providerId, action, new { current.Version });
        await WaitUntilBlockedAsync(request);
        await DbContext.Database.ExecuteSqlAsync($"UPDATE provider_media SET width = width WHERE provider_id = {providerId}");
        await transaction.CommitAsync();

        // Assert
        await ReadVersionAsync(await request);
    }

    [Fact]
    public async Task Changes_ShouldReturnConflict_WhileProfileIsInReview()
    {
        // Arrange
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync(approve: false);
        Guid mediaId = (await GetAsAdminAsync(providerId)).Media[0].Id;

        // Act
        HttpResponseMessage upload = await UploadAsync(providerId, Photo, owner.AccessToken);
        HttpResponseMessage delete = await DeleteAsync(providerId, mediaId, owner.AccessToken);

        // Assert
        await ShouldFailWith(upload, HttpStatusCode.Conflict, ProviderErrors.InReview.Code);
        await ShouldFailWith(delete, HttpStatusCode.Conflict, ProviderErrors.InReview.Code);
        FilesOf(providerId).Should().BeEmpty();
    }

    [Fact]
    public async Task Submit_ShouldReturnBadRequest_WhenThereAreTooFewPhotos()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        await FillInAsync(providerId, await AdminTokenAsync());
        uint version = await AddPhotosAsync(providerId, ProviderMedia.MinCountForReview - 1);

        // Act
        HttpResponseMessage response = await SendAsync(
            HttpMethod.Post, $"providers/{providerId}/submit", new { version }, await AdminTokenAsync());

        // Assert
        await ShouldFailWith(response, HttpStatusCode.BadRequest, ProviderErrors.PhotosRequired.Code);
    }

    [Theory]
    [InlineData("upload")]
    [InlineData("update")]
    [InlineData("delete")]
    public async Task Endpoints_ShouldCheckTheCaller(string action)
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        string parent = await ParentTokenAsync();

        // Act
        HttpResponseMessage anonymous = await SendActionAsync(action, providerId, null);
        HttpResponseMessage byParent = await SendActionAsync(action, providerId, parent);
        HttpResponseMessage unknownProvider = await SendActionAsync(action, Guid.CreateVersion7(), await AdminTokenAsync());

        // Assert
        anonymous.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        byParent.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        await ShouldFailWith(unknownProvider, HttpStatusCode.NotFound, ProviderErrors.NotFound.Code);
    }

    [Fact]
    public async Task Delete_ShouldReturnNotFound_WhenPhotoBelongsToAnotherProvider()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        Guid otherProviderId = await CreateProviderAsync();
        await AddPhotosAsync(otherProviderId, count: 1);
        Guid otherMediaId = (await GetAsAdminAsync(otherProviderId)).Media.Single().Id;

        // Act
        HttpResponseMessage response = await DeleteAsync(providerId, otherMediaId, await AdminTokenAsync());

        // Assert
        await ShouldFailWith(response, HttpStatusCode.NotFound, ProviderErrors.MediaNotFound.Code);
        (await GetAsAdminAsync(otherProviderId)).Media.Should().ContainSingle();
    }

    [Fact]
    public async Task Changes_ShouldBeAudited()
    {
        // Arrange
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();

        // Act
        EditorMediaResponse media = (await ReadUploadAsync(await UploadAsync(providerId, Photo, owner.AccessToken))).Media;
        ProviderForEditingResponse current = await GetAsAdminAsync(providerId);
        await ReadVersionAsync(await UpdateAsync(
            providerId, [.. current.Media.Select(m => (m.Id, m.Id == media.Id ? "Sala" : null))], current.Version, owner.AccessToken));
        await ReadVersionAsync(await DeleteAsync(providerId, media.Id, owner.AccessToken));

        // Assert
        List<AuditEntry> entries = await DbContext.AuditEntries.AsNoTracking()
            .Where(e => e.EntityId == providerId)
            .OrderByDescending(e => e.OccurredAtUtc).ThenByDescending(e => e.Id)
            .Take(3)
            .ToListAsync();
        entries.Should().OnlyContain(e => e.UserId == owner.UserId);
        JsonNode added = JsonNode.Parse(entries[2].Changes)!["media"]!["added"]!.AsArray().Single()!;
        added["id"]!.GetValue<Guid>().Should().Be(media.Id);
        added["isPending"]!.GetValue<bool>().Should().BeTrue();
        JsonNode.Parse(entries[1].Changes)!["media"]!["added"]!.AsArray().Single()!["caption"]!.GetValue<string>().Should().Be("Sala");
        JsonNode removed = JsonNode.Parse(entries[0].Changes)!["media"]!["removed"]!.AsArray().Single()!;
        removed["id"]!.GetValue<Guid>().Should().Be(media.Id);
    }

    [Fact]
    public async Task Upload_ShouldReturn429_PerUser_WhenRateLimitIsExceeded()
    {
        // Arrange: refused uploads count too, so no provider is needed
        const int permitLimit = 2;
        await using WebApplicationFactory<Program> limitedFactory = _factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
                services.PostConfigure<UploadRateLimitOptions>(options => options.PermitLimit = permitLimit)));
        using HttpClient client = limitedFactory.CreateClient(new WebApplicationFactoryClientOptions
        {
            HandleCookies = false,
            BaseAddress = new Uri("http://localhost/api/")
        });
        LoggedInUser user = await client.RegisterAndLoginAsync(Faker);
        LoggedInUser other = await client.RegisterAndLoginAsync(Faker);
        Guid providerId = Guid.CreateVersion7();

        // Act
        List<HttpStatusCode> statusCodes = [];
        for (int i = 0; i < permitLimit + 1; i++)
        {
            statusCodes.Add((await UploadAsync(providerId, Photo, user.AccessToken, client)).StatusCode);
        }

        HttpStatusCode forOther = (await UploadAsync(providerId, Photo, other.AccessToken, client)).StatusCode;

        // Assert
        statusCodes.Should().Equal(HttpStatusCode.Forbidden, HttpStatusCode.Forbidden, HttpStatusCode.TooManyRequests);
        forOther.Should().Be(HttpStatusCode.Forbidden, "each user has their own limit");
    }

    private static byte[] CreatePhoto()
    {
        using var image = new MagickImage(MagickColors.Orange, 1000, 750);

        return image.ToByteArray(MagickFormat.Jpeg);
    }

    private Task<HttpResponseMessage> UploadAsync(Guid providerId, byte[] file, string? accessToken, HttpClient? client = null)
    {
        var form = new MultipartFormDataContent { { new ByteArrayContent(file), "file", "photo.jpg" } };

        return PostFormAsync(client ?? HttpClient, providerId, form, accessToken);
    }

    private static Task<HttpResponseMessage> PostFormAsync(
        HttpClient client, Guid providerId, MultipartFormDataContent form, string? accessToken)
    {
        var message = new HttpRequestMessage(HttpMethod.Post, $"providers/{providerId}/media") { Content = form };
        if (accessToken is not null)
        {
            message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        }

        return client.SendAsync(message);
    }

    private static async Task<UploadProviderMediaResponse> ReadUploadAsync(HttpResponseMessage response)
    {
        response.StatusCode.Should().Be(HttpStatusCode.Created);

        return (await response.Content.ReadFromJsonAsync<UploadProviderMediaResponse>(JsonOptions))!;
    }

    private Task<HttpResponseMessage> UpdateAsync(
        Guid providerId, (Guid Id, string? Caption)[] media, uint version, string? accessToken) =>
        SendAsync(
            HttpMethod.Put, $"providers/{providerId}/media",
            new { media = media.Select(m => new { m.Id, m.Caption }), version }, accessToken);

    private Task<HttpResponseMessage> DeleteAsync(Guid providerId, Guid mediaId, string? accessToken) =>
        SendAsync(HttpMethod.Delete, $"providers/{providerId}/media/{mediaId}", null, accessToken);

    private Task<HttpResponseMessage> SendActionAsync(string action, Guid providerId, string? accessToken) => action switch
    {
        "upload" => UploadAsync(providerId, Photo, accessToken),
        "update" => UpdateAsync(providerId, [], 1, accessToken),
        _ => DeleteAsync(providerId, Guid.CreateVersion7(), accessToken)
    };

    private async Task<HttpResponseMessage> AdminActionAsync(Guid providerId, string action, object request) =>
        await SendAsync(HttpMethod.Post, $"admin/providers/{providerId}/{action}", request, await AdminTokenAsync());

    private async Task<PublicProviderResponse> GetPageAsync(string slug)
    {
        HttpResponseMessage response = await HttpClient.GetAsync($"providers/{slug}");
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        return (await response.Content.ReadFromJsonAsync<PublicProviderResponse>(JsonOptions))!;
    }

    // The configured address is that of the real API; the test server has the same paths
    private async Task<HttpResponseMessage> GetFileAsync(string url)
    {
        HttpResponseMessage response = await HttpClient.GetAsync(new Uri(url).AbsolutePath);
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        return response;
    }

    private List<string> FilesOf(Guid providerId)
    {
        string folder = Path.Combine(
            _factory.Services.GetRequiredService<LocalFileStorage>().RootPath, "providers", providerId.ToString());

        return Directory.Exists(folder) ? [.. Directory.GetFiles(folder, "*", SearchOption.AllDirectories)] : [];
    }

    private async Task WaitUntilBothAreBlockedAsync()
    {
        for (int i = 0; i < 200; i++)
        {
            int waiting = (await DbContext.Database
                .SqlQuery<int>($"SELECT count(DISTINCT pid)::int FROM pg_locks WHERE NOT granted").ToListAsync()).Single();
            if (waiting >= 2)
            {
                return;
            }

            await Task.Delay(50);
        }

        throw new TimeoutException("The uploads never waited for the lock");
    }

    /// <summary>A venue with an owner and three approved photos, published unless it should stay in review.</summary>
    private async Task<(Guid ProviderId, LoggedInUser Owner)> PublishedProviderAsync(bool approve = true)
    {
        LoggedInUser owner = await HttpClient.RegisterAndLoginAsync(Faker);
        await ConfirmEmailAsync(owner);
        District district = await GetNoviSadDistrictAsync();
        HttpResponseMessage registered = await SendAsync(HttpMethod.Post, "providers", new
        {
            name = UniqueName(),
            category = "Venue",
            address = Faker.Address.StreetAddress(),
            cityId = district.CityId,
            districtId = district.Id,
            latitude = Latitude,
            longitude = Longitude,
            phone = "063 123 4567"
        }, owner.AccessToken);
        registered.StatusCode.Should().Be(HttpStatusCode.Created);
        Guid providerId = (await registered.Content.ReadFromJsonAsync<IdResponse>(JsonOptions))!.Id;

        await FillInAsync(providerId, owner.AccessToken);
        uint version = await AddPhotosAsync(providerId);
        version = await ReadVersionAsync(await SendAsync(
            HttpMethod.Post, $"providers/{providerId}/submit", new { version }, owner.AccessToken));
        if (approve)
        {
            await ReadVersionAsync(await AdminActionAsync(providerId, "approve", new { version }));
        }

        return (providerId, owner);
    }

    /// <summary>Everything a review needs except photos.</summary>
    private async Task FillInAsync(Guid providerId, string accessToken)
    {
        uint version = await ReadVersionAsync(await SendAsync(
            HttpMethod.Put, $"providers/{providerId}/venue-details",
            new { maxChildren = 30, minAge = 3, maxAge = 10, (await GetAsAdminAsync(providerId)).Version }, accessToken));
        await ReadVersionAsync(await SendAsync(
            HttpMethod.Put, $"providers/{providerId}/booking-policy",
            new { depositType = DepositType.None, finalChildCountDays = 7, version }, accessToken));
        await AddOfferingAsync(providerId, accessToken);
    }

    private sealed record IdResponse(Guid Id);
}
