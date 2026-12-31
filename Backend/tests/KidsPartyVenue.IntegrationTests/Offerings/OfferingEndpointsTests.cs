using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using AwesomeAssertions;
using KidsPartyVenue.Application.Offerings;
using KidsPartyVenue.Application.Providers.GetProviderForEditing;
using KidsPartyVenue.Application.Providers.GetPublicProvider;
using KidsPartyVenue.Domain.Offerings;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Infrastructure.Auditing;
using KidsPartyVenue.IntegrationTests.Abstractions;
using KidsPartyVenue.IntegrationTests.Providers;
using Microsoft.EntityFrameworkCore;

namespace KidsPartyVenue.IntegrationTests.Offerings;

public sealed class OfferingEndpointsTests(IntegrationTestWebAppFactory factory) : ProviderEditorTestBase(factory)
{
    [Fact]
    public async Task Create_ShouldStoreEveryField_AndReturnItInTheEditor()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();

        // Act
        HttpResponseMessage response = await PostAsync(providerId, FullRequest());

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        response.Headers.Location!.ToString().Should().Be($"/providers/{providerId}");
        OfferingVersionResponse created = (await response.Content.ReadFromJsonAsync<OfferingVersionResponse>(JsonOptions))!;
        OfferingResponse offering = (await GetAsAdminAsync(providerId)).Offerings.Should().ContainSingle().Subject;
        offering.Id.Should().Be(created.Id);
        offering.Version.Should().Be(created.Version);
        offering.Name.Should().Be("Premium");
        offering.PricingModel.Should().Be(PricingModel.Flat);
        offering.Price.Should().Be(15_000m);
        offering.WeekendPrice.Should().Be(18_000m);
        offering.MinChildren.Should().Be(1);
        offering.MaxChildren.Should().Be(25);
        offering.DurationMinutes.Should().Be(150);
        offering.IncludedItems.Should().Equal("Torta", "Sokovi");
        offering.ExtraChild.Should().Be(new ExtraChildResponse(15, 800m));
        offering.GroupDiscount.Should().BeNull();
        offering.Variants.Should().ContainSingle().Which.Should().Match<OfferingVariantResponse>(
            v => v.Name == "Sa pićem za odrasle" && v.Surcharge == 5_000m);
        offering.Options.Select(o => o.Name).Should().Equal("Diskoteka", "Facepainting");
    }

    [Fact]
    public async Task Update_ShouldKeepTheIdsOfVariantsAndOptionsSentBack()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        await PostAsync(providerId, FullRequest());
        OfferingResponse before = (await GetAsAdminAsync(providerId)).Offerings.Single();
        Guid variantId = before.Variants.Single().Id;
        Guid optionId = before.Options.Last().Id;

        // Act
        HttpResponseMessage response = await PutAsync(providerId, before.Id, new
        {
            name = "Premium vikend",
            pricingModel = "PerChild",
            price = 1_500m,
            minChildren = 12,
            durationMinutes = 120,
            groupDiscount = new { fromChildren = 30, percent = 10 },
            variants = new object[] { new { id = variantId, name = "Sa pićem", surcharge = -1_000m }, new { name = "Duži termin", surcharge = 3_000m } },
            options = new[] { new { id = (Guid?)optionId, name = "Svetleća krila" } },
            version = before.Version
        });

        // Assert
        OfferingVersionResponse updated = (await response.Content.ReadFromJsonAsync<OfferingVersionResponse>(JsonOptions))!;
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        OfferingResponse after = (await GetAsAdminAsync(providerId)).Offerings.Single();
        after.Version.Should().Be(updated.Version).And.NotBe(before.Version);
        after.Name.Should().Be("Premium vikend");
        after.WeekendPrice.Should().BeNull();
        after.ExtraChild.Should().BeNull();
        after.IncludedItems.Should().BeEmpty();
        after.GroupDiscount.Should().Be(new GroupDiscountResponse(30, 10));
        after.Variants.Select(v => v.Name).Should().Equal("Sa pićem", "Duži termin");
        after.Variants[0].Id.Should().Be(variantId);
        after.Variants[0].Surcharge.Should().Be(-1_000m);
        after.Options.Should().ContainSingle().Which.Should().Be(new OfferingOptionResponse(optionId, "Svetleća krila"));
        (await DbContext.Set<OfferingOption>().CountAsync(o => o.OfferingId == before.Id)).Should().Be(1);
    }

    [Fact]
    public async Task ArchiveAndReorder_ShouldChangeTheListAndReturnNewVersions()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        OfferingVersionResponse first = await AddOfferingAsync(providerId, request: OfferingRequest("Prvi"));
        OfferingVersionResponse second = await AddOfferingAsync(providerId, request: OfferingRequest("Drugi"));
        OfferingVersionResponse third = await AddOfferingAsync(providerId, request: OfferingRequest("Treći"));

        // Act
        HttpResponseMessage archived = await DeleteAsync(providerId, second.Id, second.Version);
        HttpResponseMessage reordered = await ReorderAsync(providerId, [third.Id, first.Id]);

        // Assert
        archived.StatusCode.Should().Be(HttpStatusCode.NoContent);
        reordered.StatusCode.Should().Be(HttpStatusCode.OK);
        List<OfferingVersionResponse> versions = (await reordered.Content.ReadFromJsonAsync<List<OfferingVersionResponse>>(JsonOptions))!;
        ProviderForEditingResponse editor = await GetAsAdminAsync(providerId);
        editor.Offerings.Select(o => o.Name).Should().Equal("Treći", "Prvi");
        versions.Should().Equal(editor.Offerings.Select(o => new OfferingVersionResponse(o.Id, o.Version!.Value)));
        Offering row = await DbContext.Offerings.AsNoTracking().SingleAsync(o => o.Id == second.Id);
        row.ArchivedAtUtc.Should().NotBeNull();
    }

    [Fact]
    public async Task PublicPage_ShouldShowActiveOfferingsWithoutVersions_AndRefreshAfterEachWrite()
    {
        // Arrange: published directly, as GetPublicProviderTests does, and the page cached
        Guid providerId = await CreateProviderAsync();
        await DbContext.Database.ExecuteSqlAsync($"UPDATE providers SET status = 'Published' WHERE id = {providerId}");
        string slug = await DbContext.Providers.AsNoTracking().Where(p => p.Id == providerId).Select(p => p.Slug).SingleAsync();
        (await GetPageAsync(slug)).Offerings.Should().BeEmpty();

        // Act and Assert: create
        OfferingVersionResponse first = await AddOfferingAsync(providerId, request: OfferingRequest("Prvi"));
        OfferingVersionResponse second = await AddOfferingAsync(providerId, request: OfferingRequest("Drugi"));
        JsonArray offerings = (await GetPageJsonAsync(slug))["offerings"]!.AsArray();
        offerings.Select(o => o!["name"]!.GetValue<string>()).Should().Equal("Prvi", "Drugi");
        offerings[0]!.AsObject().ContainsKey("version").Should().BeFalse();

        // Update
        (await PutAsync(providerId, first.Id, new { name = "Prvi novi", pricingModel = "PerChild", price = 1_000m, minChildren = 10, durationMinutes = 120, version = first.Version }))
            .StatusCode.Should().Be(HttpStatusCode.OK);
        (await GetPageAsync(slug)).Offerings[0].Name.Should().Be("Prvi novi");

        // Reorder
        (await ReorderAsync(providerId, [second.Id, first.Id])).StatusCode.Should().Be(HttpStatusCode.OK);
        (await GetPageAsync(slug)).Offerings.Select(o => o.Name).Should().Equal("Drugi", "Prvi novi");

        // Archive
        OfferingResponse current = (await GetAsAdminAsync(providerId)).Offerings.Single(o => o.Id == second.Id);
        (await DeleteAsync(providerId, second.Id, current.Version!.Value)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await GetPageAsync(slug)).Offerings.Should().ContainSingle().Which.Name.Should().Be("Prvi novi");
    }

    [Fact]
    public async Task Submit_ShouldFailWithOfferingRequired_UntilTheVenueHasAnActiveOffering()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        uint version = await FillInAsync(providerId);
        OfferingVersionResponse offering = await AddOfferingAsync(providerId);
        (await DeleteAsync(providerId, offering.Id, offering.Version)).StatusCode.Should().Be(HttpStatusCode.NoContent);

        // Act
        HttpResponseMessage withArchivedOnly = await SubmitAsync(providerId, version);
        await AddOfferingAsync(providerId);
        HttpResponseMessage withActive = await SubmitAsync(providerId, version);

        // Assert
        await ShouldFailWith(withArchivedOnly, HttpStatusCode.BadRequest, ProviderErrors.OfferingRequired.Code);
        withActive.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Writes_ShouldFailWithInReview_WhileTheProviderWaitsForReview()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        uint version = await FillInAsync(providerId);
        OfferingVersionResponse offering = await AddOfferingAsync(providerId);
        (await SubmitAsync(providerId, version)).StatusCode.Should().Be(HttpStatusCode.OK);

        // Act
        HttpResponseMessage create = await PostAsync(providerId, OfferingRequest());
        HttpResponseMessage update = await PutAsync(providerId, offering.Id, Versioned(offering.Version));
        HttpResponseMessage archive = await DeleteAsync(providerId, offering.Id, offering.Version);
        HttpResponseMessage reorder = await ReorderAsync(providerId, [offering.Id]);

        // Assert
        foreach (HttpResponseMessage response in new[] { create, update, archive, reorder })
        {
            await ShouldFailWith(response, HttpStatusCode.Conflict, ProviderErrors.InReview.Code);
        }
    }

    [Fact]
    public async Task Create_ShouldReturnBadRequest_WhenPriceIsNotWholeDinars()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();

        // Act
        HttpResponseMessage response = await PostAsync(providerId, new
        {
            name = "Osnovni", pricingModel = "PerChild", price = 1_200.5m, minChildren = 10, durationMinutes = 120
        });

        // Assert
        await ShouldFailWith(response, HttpStatusCode.BadRequest, OfferingErrors.InvalidPrice.Code);
    }

    [Fact]
    public async Task Create_ShouldReturnConflict_WhenProviderAlreadyHasMaxOfferings()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        for (int i = 0; i < Offering.MaxCount; i++)
        {
            await AddOfferingAsync(providerId);
        }

        // Act
        HttpResponseMessage response = await PostAsync(providerId, OfferingRequest());

        // Assert
        await ShouldFailWith(response, HttpStatusCode.Conflict, OfferingErrors.TooMany.Code);
    }

    [Fact]
    public async Task UpdateAndArchive_ShouldReturnConflict_WhenVersionIsStale()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        OfferingVersionResponse offering = await AddOfferingAsync(providerId);
        (await PutAsync(providerId, offering.Id, Versioned(offering.Version))).StatusCode.Should().Be(HttpStatusCode.OK);

        // Act
        HttpResponseMessage update = await PutAsync(providerId, offering.Id, Versioned(offering.Version));
        HttpResponseMessage archive = await DeleteAsync(providerId, offering.Id, offering.Version);

        // Assert
        await ShouldFailWith(update, HttpStatusCode.Conflict, OfferingErrors.ConcurrencyConflict.Code);
        await ShouldFailWith(archive, HttpStatusCode.Conflict, OfferingErrors.ConcurrencyConflict.Code);
    }

    [Fact]
    public async Task Reorder_ShouldReturnConflict_WhenTheListMissesAnActiveOffering()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        OfferingVersionResponse first = await AddOfferingAsync(providerId);
        await AddOfferingAsync(providerId);

        // Act
        HttpResponseMessage response = await ReorderAsync(providerId, [first.Id]);

        // Assert
        await ShouldFailWith(response, HttpStatusCode.Conflict, OfferingErrors.OrderMismatch.Code);
    }

    [Fact]
    public async Task UpdateAndArchive_ShouldReturnNotFound_ForAnotherProvidersOrAnArchivedOffering()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        Guid otherProviderId = await CreateProviderAsync();
        OfferingVersionResponse other = await AddOfferingAsync(otherProviderId);
        OfferingVersionResponse archived = await AddOfferingAsync(providerId);
        (await DeleteAsync(providerId, archived.Id, archived.Version)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        uint archivedVersion = (await DbContext.Offerings.AsNoTracking()
            .Where(o => o.Id == archived.Id)
            .Select(o => EF.Property<uint>(o, "Version"))
            .SingleAsync());

        // Act
        HttpResponseMessage updateOther = await PutAsync(providerId, other.Id, Versioned(other.Version));
        HttpResponseMessage archiveOther = await DeleteAsync(providerId, other.Id, other.Version);
        HttpResponseMessage archiveAgain = await DeleteAsync(providerId, archived.Id, archivedVersion);

        // Assert
        await ShouldFailWith(updateOther, HttpStatusCode.NotFound, OfferingErrors.NotFound.Code);
        await ShouldFailWith(archiveOther, HttpStatusCode.NotFound, OfferingErrors.NotFound.Code);
        await ShouldFailWith(archiveAgain, HttpStatusCode.NotFound, OfferingErrors.NotFound.Code);
    }

    [Fact]
    public async Task Create_ShouldReturnUnauthorized_WhenTokenIsMissing()
    {
        // Act
        HttpResponseMessage response = await SendAsync(HttpMethod.Post, $"providers/{Guid.CreateVersion7()}/offerings", OfferingRequest(), null);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Writes_ShouldReturnForbidden_WhenUserIsNotAMember()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        OfferingVersionResponse offering = await AddOfferingAsync(providerId);
        string parentToken = await ParentTokenAsync();

        // Act
        HttpResponseMessage create = await SendAsync(HttpMethod.Post, $"providers/{providerId}/offerings", OfferingRequest(), parentToken);
        HttpResponseMessage reorder = await SendAsync(
            HttpMethod.Put, $"providers/{providerId}/offerings/order", new { offeringIds = new[] { offering.Id } }, parentToken);

        // Assert
        create.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        reorder.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Writes_ShouldBeRecordedInTheAuditLog_WithTheOfferingsChildren()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        HttpResponseMessage created = await PostAsync(providerId, FullRequest());
        OfferingVersionResponse offering = (await created.Content.ReadFromJsonAsync<OfferingVersionResponse>(JsonOptions))!;

        // Act
        await DeleteAsync(providerId, offering.Id, offering.Version);

        // Assert
        List<AuditEntry> entries = await DbContext.AuditEntries.AsNoTracking()
            .Where(e => e.EntityId == offering.Id)
            .OrderBy(e => e.OccurredAtUtc).ThenBy(e => e.Id)
            .ToListAsync();
        entries.Select(e => e.Action).Should().Equal(AuditAction.Created, AuditAction.Updated);
        entries.Should().AllSatisfy(e => e.EntityType.Should().Be(nameof(Offering)));
        JsonObject creation = JsonNode.Parse(entries[0].Changes)!.AsObject();
        creation["name"]!["new"]!.GetValue<string>().Should().Be("Premium");
        creation["extraChild.pricePerChild"]!["new"]!.GetValue<decimal>().Should().Be(800m);
        creation["includedItems"]!["added"]!.AsArray().Select(i => i!["text"]!.GetValue<string>()).Should().Equal("Torta", "Sokovi");
        creation["variants"]!["added"]!.AsArray().Should().ContainSingle();
        creation["options"]!["added"]!.AsArray().Should().HaveCount(2);
        JsonNode.Parse(entries[1].Changes)!["archivedAtUtc"]!["new"].Should().NotBeNull();
    }

    private static object FullRequest() => new
    {
        name = "Premium",
        pricingModel = "Flat",
        price = 15_000m,
        weekendPrice = 18_000m,
        minChildren = 1,
        maxChildren = 25,
        durationMinutes = 150,
        includedItems = new[] { "Torta", "Sokovi" },
        extraChild = new { includedChildren = 15, pricePerChild = 800m },
        variants = new[] { new { name = "Sa pićem za odrasle", surcharge = 5_000m } },
        options = new[] { new { name = "Diskoteka" }, new { name = "Facepainting" } }
    };

    private static object Versioned(uint version) =>
        new { name = "Osnovni", pricingModel = "PerChild", price = 1_200m, minChildren = 10, durationMinutes = 120, version };

    private async Task<HttpResponseMessage> PostAsync(Guid providerId, object request) =>
        await SendAsync(HttpMethod.Post, $"providers/{providerId}/offerings", request, await AdminTokenAsync());

    private async Task<HttpResponseMessage> PutAsync(Guid providerId, Guid offeringId, object request) =>
        await SendAsync(HttpMethod.Put, $"providers/{providerId}/offerings/{offeringId}", request, await AdminTokenAsync());

    private async Task<HttpResponseMessage> DeleteAsync(Guid providerId, Guid offeringId, uint version) =>
        await SendAsync(HttpMethod.Delete, $"providers/{providerId}/offerings/{offeringId}?version={version}", null, await AdminTokenAsync());

    private async Task<HttpResponseMessage> ReorderAsync(Guid providerId, Guid[] offeringIds) =>
        await SendAsync(HttpMethod.Put, $"providers/{providerId}/offerings/order", new { offeringIds }, await AdminTokenAsync());

    private async Task<HttpResponseMessage> SubmitAsync(Guid providerId, uint version) =>
        await SendAsync(HttpMethod.Post, $"providers/{providerId}/submit", new { version }, await AdminTokenAsync());

    /// <summary>Venue details, a booking policy and photos, everything but an offering a venue needs for review.</summary>
    private async Task<uint> FillInAsync(Guid providerId)
    {
        uint version = await ReadVersionAsync(await PutAsAdminAsync(
            providerId, "venue-details", new { maxChildren = 30, minAge = 3, maxAge = 10, (await GetAsAdminAsync(providerId)).Version }));

        await ReadVersionAsync(await PutAsAdminAsync(
            providerId, "booking-policy", new { depositType = "None", finalChildCountDays = 7, version }));

        return await AddPhotosAsync(providerId);
    }

    private async Task<PublicProviderResponse> GetPageAsync(string slug)
    {
        HttpResponseMessage response = await HttpClient.GetAsync($"providers/{slug}");
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        return (await response.Content.ReadFromJsonAsync<PublicProviderResponse>(JsonOptions))!;
    }

    private async Task<JsonObject> GetPageJsonAsync(string slug)
    {
        HttpResponseMessage response = await HttpClient.GetAsync($"providers/{slug}");
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        return (await response.Content.ReadFromJsonAsync<JsonObject>())!;
    }
}
