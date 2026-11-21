using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using AwesomeAssertions;
using KidsPartyVenue.Application.Providers.GetProviderForEditing;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Cities;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;
using KidsPartyVenue.Infrastructure.Auditing;
using KidsPartyVenue.IntegrationTests.Abstractions;
using KidsPartyVenue.IntegrationTests.Users;
using Microsoft.EntityFrameworkCore;

namespace KidsPartyVenue.IntegrationTests.Providers;

public sealed class ProviderModerationTests(IntegrationTestWebAppFactory factory) : ProviderEditorTestBase(factory)
{
    [Fact]
    public async Task OwnerRename_ShouldGoLiveAndFlagModeration_WhenProfileIsPublished()
    {
        // Arrange
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        string name = UniqueName();

        // Act
        HttpResponseMessage response = await RenameAsync(before, name, owner.AccessToken);

        // Assert
        await ReadVersionAsync(response);
        ProviderForEditingResponse after = await GetAsAdminAsync(providerId);
        after.Name.Should().Be(name);
        after.ModerationRequestedAtUtc.Should().NotBeNull();
        after.Status.Should().Be(ProviderStatus.Published);
        (await GetPublicNameAsync(after.Slug)).Should().Be(name);
    }

    [Fact]
    public async Task AdminRename_ShouldNotFlagModeration()
    {
        // Arrange
        (Guid providerId, _) = await PublishedProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);

        // Act
        await ReadVersionAsync(await RenameAsync(before, UniqueName(), await AdminTokenAsync()));

        // Assert
        (await GetAsAdminAsync(providerId)).ModerationRequestedAtUtc.Should().BeNull();
    }

    [Fact]
    public async Task ApproveChanges_ShouldClearFlag_AndConflictWhenNothingIsLeft()
    {
        // Arrange
        Guid providerId = await FlaggedProviderAsync();

        // Act
        uint version = await ReadVersionAsync(await ApproveChangesAsync(providerId, (await GetAsAdminAsync(providerId)).Version));
        HttpResponseMessage second = await ApproveChangesAsync(providerId, version);

        // Assert
        ProviderForEditingResponse after = await GetAsAdminAsync(providerId);
        after.ModerationRequestedAtUtc.Should().BeNull();
        after.Status.Should().Be(ProviderStatus.Published);
        after.Version.Should().Be(version);
        await ShouldFailWith(second, HttpStatusCode.Conflict, ProviderErrors.NoChangesToApprove.Code);
    }

    [Fact]
    public async Task ApproveChanges_ShouldReturnConflict_WhenVersionIsStale()
    {
        // Arrange: the version read before the owner's rename
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        uint stale = before.Version;
        await ReadVersionAsync(await RenameAsync(before, UniqueName(), owner.AccessToken));

        // Act
        HttpResponseMessage response = await ApproveChangesAsync(providerId, stale);

        // Assert
        await ShouldFailWith(response, HttpStatusCode.Conflict, ProviderErrors.ConcurrencyConflict.Code);
    }

    [Fact]
    public async Task ApproveChanges_ShouldWork_WhenProfileIsSuspended()
    {
        // Arrange
        Guid providerId = await FlaggedProviderAsync();
        uint version = await ReadVersionAsync(await SendAsync(
            HttpMethod.Post, $"admin/providers/{providerId}/suspend",
            new { reason = "Provera imena", (await GetAsAdminAsync(providerId)).Version }, await AdminTokenAsync()));
        (await GetAsAdminAsync(providerId)).ModerationRequestedAtUtc.Should().NotBeNull();

        // Act
        HttpResponseMessage response = await ApproveChangesAsync(providerId, version);

        // Assert
        await ReadVersionAsync(response);
        ProviderForEditingResponse after = await GetAsAdminAsync(providerId);
        after.ModerationRequestedAtUtc.Should().BeNull();
        after.SuspendedAtUtc.Should().NotBeNull();
    }

    [Fact]
    public async Task ApproveChanges_ShouldReturnForbidden_WhenCallerIsOwner()
    {
        // Arrange
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();

        // Act
        HttpResponseMessage response = await SendAsync(
            HttpMethod.Post, $"admin/providers/{providerId}/approve-changes",
            new { (await GetAsAdminAsync(providerId)).Version }, owner.AccessToken);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task ApproveChanges_ShouldReturnUnauthorized_WhenTokenIsMissing()
    {
        // Act
        HttpResponseMessage response = await SendAsync(
            HttpMethod.Post, $"admin/providers/{Guid.CreateVersion7()}/approve-changes", new { version = 1 }, null);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task ApproveChanges_ShouldReturnNotFound_WhenProviderDoesNotExist()
    {
        // Act
        HttpResponseMessage response = await ApproveChangesAsync(Guid.CreateVersion7(), 1);

        // Assert
        await ShouldFailWith(response, HttpStatusCode.NotFound, ProviderErrors.NotFound.Code);
    }

    [Fact]
    public async Task Moderation_ShouldBeAudited_WithOwnerAndAdmin()
    {
        // Arrange
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        uint version = await ReadVersionAsync(await RenameAsync(await GetAsAdminAsync(providerId), UniqueName(), owner.AccessToken));

        // Act
        await ReadVersionAsync(await ApproveChangesAsync(providerId, version));

        // Assert
        List<AuditEntry> entries = await DbContext.AuditEntries.AsNoTracking()
            .Where(e => e.EntityId == providerId)
            .OrderBy(e => e.OccurredAtUtc).ThenBy(e => e.Id)
            .ToListAsync();
        JsonObject flagged = JsonNode.Parse(entries[^2].Changes)!.AsObject();
        entries[^2].UserId.Should().Be(owner.UserId);
        flagged["moderationRequestedAtUtc"]!["old"].Should().BeNull();
        flagged["moderationRequestedAtUtc"]!["new"].Should().NotBeNull();
        JsonObject approved = JsonNode.Parse(entries[^1].Changes)!.AsObject();
        entries[^1].UserId.Should().NotBe(owner.UserId).And.NotBeNull();
        approved["moderationRequestedAtUtc"]!["new"].Should().BeNull();
    }

    /// <summary>A parent registers a complete venue in Novi Sad, submits it and the admin approves it.</summary>
    private async Task<(Guid ProviderId, LoggedInUser Owner)> PublishedProviderAsync()
    {
        LoggedInUser owner = await HttpClient.RegisterAndLoginAsync(Faker);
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

        uint version = await ReadVersionAsync(await SendAsync(
            HttpMethod.Put, $"providers/{providerId}/venue-details",
            Details((await GetAsAdminAsync(providerId)).Version), owner.AccessToken));
        version = await ReadVersionAsync(await SendAsync(
            HttpMethod.Put, $"providers/{providerId}/booking-policy",
            new { depositType = DepositType.None, freeCancellationDays = 7, version }, owner.AccessToken));
        version = await ReadVersionAsync(await SendAsync(
            HttpMethod.Post, $"providers/{providerId}/submit", new { version }, owner.AccessToken));
        await ReadVersionAsync(await SendAsync(
            HttpMethod.Post, $"admin/providers/{providerId}/approve", new { version }, await AdminTokenAsync()));

        return (providerId, owner);
    }

    private async Task<Guid> FlaggedProviderAsync()
    {
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        await ReadVersionAsync(await RenameAsync(await GetAsAdminAsync(providerId), UniqueName(), owner.AccessToken));

        return providerId;
    }

    private Task<HttpResponseMessage> RenameAsync(ProviderForEditingResponse current, string name, string accessToken) =>
        SendAsync(HttpMethod.Put, $"providers/{current.Id}/basic-info", new
        {
            name,
            current.Description,
            current.Address,
            current.CityId,
            current.DistrictId,
            current.Latitude,
            current.Longitude,
            current.Phone,
            current.Version
        }, accessToken);

    private async Task<HttpResponseMessage> ApproveChangesAsync(Guid providerId, uint version) =>
        await SendAsync(HttpMethod.Post, $"admin/providers/{providerId}/approve-changes", new { version }, await AdminTokenAsync());

    private async Task<string> GetPublicNameAsync(string slug)
    {
        HttpResponseMessage response = await HttpClient.GetAsync($"providers/{slug}");
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        return (await response.Content.ReadFromJsonAsync<JsonObject>())!["name"]!.GetValue<string>();
    }

    private static object Details(uint version) => new
    {
        maxChildren = 30,
        minAge = 3,
        maxAge = 10,
        outsideCatering = OutsideFoodRule.NotAllowed,
        outsideCake = OutsideFoodRule.Allowed,
        foodService = FoodService.Included,
        hasOwnAnimator = true,
        hasOwnPhotographer = false,
        hasSmokingArea = false,
        version
    };

    private sealed record IdResponse(Guid Id);
}
