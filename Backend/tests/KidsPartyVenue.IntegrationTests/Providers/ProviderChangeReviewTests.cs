using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using AwesomeAssertions;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Lookups;
using KidsPartyVenue.Application.Providers.GetProviderForEditing;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Cities;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Infrastructure.Auditing;
using KidsPartyVenue.IntegrationTests.Abstractions;
using KidsPartyVenue.IntegrationTests.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Providers;

public sealed class ProviderChangeReviewTests(IntegrationTestWebAppFactory factory) : ProviderEditorTestBase(factory)
{
    private readonly IntegrationTestWebAppFactory _factory = factory;

    [Fact]
    public async Task OwnerRename_ShouldWaitForAdmin_WhenProfileIsPublished()
    {
        // Arrange
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        string name = UniqueName();

        // Act
        HttpResponseMessage response = await EditAsync(before, name, "Novi opis", owner.AccessToken);

        // Assert
        await ReadVersionAsync(response);
        ProviderForEditingResponse after = await GetAsAdminAsync(providerId);
        after.Name.Should().Be(before.Name);
        after.Description.Should().Be(before.Description);
        after.PendingChanges.Should().NotBeNull();
        after.PendingChanges!.Name.Should().Be(name);
        after.PendingChanges.DescriptionChanged.Should().BeTrue();
        after.PendingChanges.Description.Should().Be("Novi opis");
        after.PendingChanges.ReturnedAtUtc.Should().BeNull();
        after.Status.Should().Be(ProviderStatus.Published);
        (await GetPublicNameAsync(after.Slug)).Should().Be(before.Name);
    }

    [Fact]
    public async Task AdminRename_ShouldGoLive()
    {
        // Arrange
        (Guid providerId, _) = await PublishedProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        string name = UniqueName();

        // Act
        await ReadVersionAsync(await EditAsync(before, name, before.Description, await AdminTokenAsync()));

        // Assert
        ProviderForEditingResponse after = await GetAsAdminAsync(providerId);
        after.Name.Should().Be(name);
        after.PendingChanges.Should().BeNull();
        (await GetPublicNameAsync(after.Slug)).Should().Be(name);
    }

    [Fact]
    public async Task ApproveChanges_ShouldPublishPendingName_AndConflictWhenNothingIsLeft()
    {
        // Arrange
        (Guid providerId, string pendingName) = await ProviderWithPendingNameAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        (await GetPublicNameAsync(before.Slug)).Should().Be(before.Name);

        // Act
        uint version = await ReadVersionAsync(await ApproveChangesAsync(providerId, before.Version));
        HttpResponseMessage second = await ApproveChangesAsync(providerId, version);

        // Assert
        ProviderForEditingResponse after = await GetAsAdminAsync(providerId);
        after.Name.Should().Be(pendingName);
        after.PendingChanges.Should().BeNull();
        after.Status.Should().Be(ProviderStatus.Published);
        after.Version.Should().Be(version);
        (await GetPublicNameAsync(after.Slug)).Should().Be(pendingName);
        await ShouldFailWith(second, HttpStatusCode.Conflict, ProviderErrors.NoChangesToApprove.Code);
    }

    [Fact]
    public async Task Search_ShouldFindTheNewTexts_OnlyAfterTheyAreApproved()
    {
        // Arrange: words of letters only, unlike any other test's
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        string nameWord = UniqueWord();
        string descriptionWord = UniqueWord();
        uint version = await ReadVersionAsync(
            await EditAsync(before, $"Igraonica {nameWord}", $"Opis {descriptionWord}", owner.AccessToken));

        // Act
        int whilePending = await CountFoundAsync(nameWord) + await CountFoundAsync(descriptionWord);
        await ReadVersionAsync(await ApproveChangesAsync(providerId, version));
        await _factory.Services.GetRequiredService<ICacheService>().RemoveByTagAsync(LookupsCache.Tag); // the stored search pages

        // Assert
        whilePending.Should().Be(0);
        (await CountFoundAsync(nameWord)).Should().Be(1);
        (await CountFoundAsync(descriptionWord)).Should().Be(1);
    }

    [Fact]
    public async Task ApproveChanges_ShouldReturnConflict_WhenVersionIsStale()
    {
        // Arrange: the admin read the set, then the owner changed it again
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        await ReadVersionAsync(await EditAsync(before, UniqueName(), before.Description, owner.AccessToken));
        ProviderForEditingResponse seen = await GetAsAdminAsync(providerId);
        await ReadVersionAsync(await EditAsync(seen, UniqueName(), seen.Description, owner.AccessToken));

        // Act
        HttpResponseMessage response = await ApproveChangesAsync(providerId, seen.Version);

        // Assert
        await ShouldFailWith(response, HttpStatusCode.Conflict, ProviderErrors.ConcurrencyConflict.Code);
    }

    [Fact]
    public async Task ReturnChanges_ShouldKeepPendingName_AndOwnerChangeShouldResubmit()
    {
        // Arrange
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        await ReadVersionAsync(await EditAsync(before, UniqueName(), before.Description, owner.AccessToken));

        // Act
        await ReadVersionAsync(await ReturnChangesAsync(providerId, "  Ime nije dozvoljeno ", (await GetAsAdminAsync(providerId)).Version));
        ProviderForEditingResponse returned = await GetAsAdminAsync(providerId);
        HttpResponseMessage approveReturned = await ApproveChangesAsync(providerId, returned.Version);
        string fixedName = UniqueName();
        await ReadVersionAsync(await EditAsync(returned, fixedName, returned.Description, owner.AccessToken));

        // Assert
        returned.Name.Should().Be(before.Name);
        returned.PendingChanges!.ReturnedAtUtc.Should().NotBeNull();
        returned.PendingChanges.ReturnComment.Should().Be("Ime nije dozvoljeno");
        await ShouldFailWith(approveReturned, HttpStatusCode.Conflict, ProviderErrors.NoChangesToApprove.Code);
        ProviderForEditingResponse resubmitted = await GetAsAdminAsync(providerId);
        resubmitted.PendingChanges!.Name.Should().Be(fixedName);
        resubmitted.PendingChanges.ReturnedAtUtc.Should().BeNull();
        resubmitted.PendingChanges.ReturnComment.Should().BeNull();
    }

    [Fact]
    public async Task ReturnChanges_ShouldReturnBadRequest_WhenCommentIsBlank()
    {
        // Arrange
        (Guid providerId, _) = await ProviderWithPendingNameAsync();

        // Act
        HttpResponseMessage response = await ReturnChangesAsync(providerId, "  ", (await GetAsAdminAsync(providerId)).Version);

        // Assert
        await ShouldFailWith(response, HttpStatusCode.BadRequest, ProviderErrors.ReturnCommentRequired.Code);
    }

    [Fact]
    public async Task ReturnChanges_ShouldReturnConflict_WhenNothingIsPending()
    {
        // Arrange
        (Guid providerId, _) = await PublishedProviderAsync();

        // Act
        HttpResponseMessage response = await ReturnChangesAsync(providerId, "Ime nije dozvoljeno", (await GetAsAdminAsync(providerId)).Version);

        // Assert
        await ShouldFailWith(response, HttpStatusCode.Conflict, ProviderErrors.NoChangesToReturn.Code);
    }

    [Theory]
    [InlineData("approve-changes")]
    [InlineData("return-changes")]
    public async Task ReviewEndpoints_ShouldReturnForbidden_WhenCallerIsOwner(string action)
    {
        // Arrange
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();

        // Act
        HttpResponseMessage response = await SendAsync(
            HttpMethod.Post, $"admin/providers/{providerId}/{action}",
            new { comment = "Ime nije dozvoljeno", (await GetAsAdminAsync(providerId)).Version }, owner.AccessToken);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Theory]
    [InlineData("approve-changes")]
    [InlineData("return-changes")]
    public async Task ReviewEndpoints_ShouldReturnUnauthorized_WhenTokenIsMissing(string action)
    {
        // Act
        HttpResponseMessage response = await SendAsync(
            HttpMethod.Post, $"admin/providers/{Guid.CreateVersion7()}/{action}",
            new { comment = "Ime nije dozvoljeno", version = 1 }, null);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Theory]
    [InlineData("approve-changes")]
    [InlineData("return-changes")]
    public async Task ReviewEndpoints_ShouldReturnNotFound_WhenProviderDoesNotExist(string action)
    {
        // Act
        HttpResponseMessage response = await SendAsync(
            HttpMethod.Post, $"admin/providers/{Guid.CreateVersion7()}/{action}",
            new { comment = "Ime nije dozvoljeno", version = 1 }, await AdminTokenAsync());

        // Assert
        await ShouldFailWith(response, HttpStatusCode.NotFound, ProviderErrors.NotFound.Code);
    }

    [Fact]
    public async Task ChangeReview_ShouldBeAudited_WithOwnerAndAdmin()
    {
        // Arrange: the owner renames, the admin returns it, the owner fixes it
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        await ReadVersionAsync(await EditAsync(before, UniqueName(), before.Description, owner.AccessToken));
        await ReadVersionAsync(await ReturnChangesAsync(providerId, "Ime nije dozvoljeno", (await GetAsAdminAsync(providerId)).Version));
        string name = UniqueName();
        uint version = await ReadVersionAsync(await EditAsync(await GetAsAdminAsync(providerId), name, before.Description, owner.AccessToken));

        // Act
        await ReadVersionAsync(await ApproveChangesAsync(providerId, version));

        // Assert
        Guid adminId = await GetAdminIdAsync();
        List<AuditEntry> entries = await DbContext.AuditEntries.AsNoTracking()
            .Where(e => e.EntityId == providerId)
            .OrderBy(e => e.OccurredAtUtc).ThenBy(e => e.Id)
            .ToListAsync();

        JsonObject held = JsonNode.Parse(entries[^4].Changes)!.AsObject();
        entries[^4].UserId.Should().Be(owner.UserId);
        held["pendingName"]!["new"].Should().NotBeNull();
        held["changesSubmittedAtUtc"]!["new"].Should().NotBeNull();
        held.ContainsKey("name").Should().BeFalse();

        JsonObject returned = JsonNode.Parse(entries[^3].Changes)!.AsObject();
        entries[^3].UserId.Should().Be(adminId);
        returned["changesReturnComment"]!["new"]!.GetValue<string>().Should().Be("Ime nije dozvoljeno");
        returned["changesReturnedAtUtc"]!["new"].Should().NotBeNull();

        JsonObject resubmitted = JsonNode.Parse(entries[^2].Changes)!.AsObject();
        entries[^2].UserId.Should().Be(owner.UserId);
        resubmitted["pendingName"]!["new"]!.GetValue<string>().Should().Be(name);
        resubmitted["changesReturnComment"]!["new"].Should().BeNull();

        JsonObject approved = JsonNode.Parse(entries[^1].Changes)!.AsObject();
        entries[^1].UserId.Should().Be(adminId);
        approved["name"]!["new"]!.GetValue<string>().Should().Be(name);
        approved["pendingName"]!["new"].Should().BeNull();
    }

    /// <summary>A parent registers a complete venue in Novi Sad, submits it and the admin approves it.</summary>
    private async Task<(Guid ProviderId, LoggedInUser Owner)> PublishedProviderAsync()
    {
        LoggedInUser owner = await HttpClient.RegisterAndLoginAsync(Faker);
        await ConfirmEmailAsync(owner);
        District district = await GetNoviSadDistrictAsync();
        HttpResponseMessage registered = await SendAsync(HttpMethod.Post, "providers", new
        {
            name = UniqueName(),
            category = "Venue",
            description = "Igraonica za decu do 10 godina.",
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
            new { maxChildren = 30, minAge = 3, maxAge = 10, (await GetAsAdminAsync(providerId)).Version },
            owner.AccessToken));
        await ReadVersionAsync(await SendAsync(
            HttpMethod.Put, $"providers/{providerId}/booking-policy",
            new { depositType = DepositType.None, finalChildCountDays = 7, version }, owner.AccessToken));
        await AddOfferingAsync(providerId, owner.AccessToken);
        version = await AddPhotosAsync(providerId);
        version = await ReadVersionAsync(await SendAsync(
            HttpMethod.Post, $"providers/{providerId}/submit", new { version }, owner.AccessToken));
        await ReadVersionAsync(await SendAsync(
            HttpMethod.Post, $"admin/providers/{providerId}/approve", new { version }, await AdminTokenAsync()));

        return (providerId, owner);
    }

    private async Task<(Guid ProviderId, string PendingName)> ProviderWithPendingNameAsync()
    {
        (Guid providerId, LoggedInUser owner) = await PublishedProviderAsync();
        ProviderForEditingResponse current = await GetAsAdminAsync(providerId);
        string name = UniqueName();
        await ReadVersionAsync(await EditAsync(current, name, current.Description, owner.AccessToken));

        return (providerId, name);
    }

    private Task<HttpResponseMessage> EditAsync(
        ProviderForEditingResponse current, string name, string? description, string accessToken) =>
        SendAsync(HttpMethod.Put, $"providers/{current.Id}/basic-info", new
        {
            name,
            description,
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

    private async Task<HttpResponseMessage> ReturnChangesAsync(Guid providerId, string comment, uint version) =>
        await SendAsync(
            HttpMethod.Post, $"admin/providers/{providerId}/return-changes", new { comment, version }, await AdminTokenAsync());

    private async Task<string> GetPublicNameAsync(string slug)
    {
        HttpResponseMessage response = await HttpClient.GetAsync($"providers/{slug}");
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        return (await response.Content.ReadFromJsonAsync<JsonObject>())!["name"]!.GetValue<string>();
    }

    private static string UniqueWord() =>
        string.Concat(Guid.NewGuid().ToString("N").Select(c => (char)('g' + Convert.ToInt32(c.ToString(), 16))));

    private async Task<int> CountFoundAsync(string text)
    {
        HttpResponseMessage response = await HttpClient.GetAsync($"providers/search?city=novi-sad&category=Venue&text={text}");
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        return (await response.Content.ReadFromJsonAsync<JsonObject>())!["totalCount"]!.GetValue<int>();
    }

    private Task<Guid> GetAdminIdAsync()
    {
        string email = _factory.Services.GetRequiredService<IConfiguration>()["Seed:AdminEmail"]!;

        return DbContext.Users.AsNoTracking().Where(u => u.Email == email).Select(u => u.Id).SingleAsync();
    }

    private sealed record IdResponse(Guid Id);
}
