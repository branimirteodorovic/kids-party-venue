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
using KidsPartyVenue.Infrastructure.Database;
using KidsPartyVenue.IntegrationTests.Abstractions;
using KidsPartyVenue.IntegrationTests.Providers;
using KidsPartyVenue.IntegrationTests.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Auditing;

public sealed class AuditLogTests(IntegrationTestWebAppFactory factory) : ProviderEditorTestBase(factory)
{
    private readonly IntegrationTestWebAppFactory _factory = factory;

    [Fact]
    public async Task AdminCreate_ShouldWriteCreatedEntry_WithAdminAndNewValues()
    {
        // Arrange
        District district = await GetNoviSadDistrictAsync();
        string name = UniqueName();

        // Act
        HttpResponseMessage response = await SendAsync(HttpMethod.Post, "admin/providers", new
        {
            name,
            category = "Venue",
            address = "Futoška 1",
            cityId = district.CityId,
            districtId = district.Id,
            latitude = Latitude,
            longitude = Longitude,
            phone = "063 123 4567"
        }, await AdminTokenAsync());

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        Guid providerId = (await response.Content.ReadFromJsonAsync<IdResponse>(JsonOptions))!.Id;
        AuditEntry entry = (await GetEntriesAsync(providerId)).Should().ContainSingle().Subject;
        entry.Action.Should().Be(AuditAction.Created);
        entry.EntityType.Should().Be(nameof(Provider));
        entry.UserId.Should().Be(await GetAdminIdAsync());
        entry.TraceId.Should().NotBeNullOrEmpty();
        JsonObject changes = Parse(entry);
        New(changes, "name").Should().Be(name);
        New(changes, "status").Should().Be("Draft");
        New(changes, "category").Should().Be("Venue");
        New(changes, "phone").Should().Be("+381631234567");
        New(changes, "createdAtUtc").Should().EndWith("Z");
        changes["cityId"]!["new"]!.GetValue<Guid>().Should().Be(district.CityId);
        changes["districtId"]!["new"]!.GetValue<Guid>().Should().Be(district.Id);
        changes["location"]!["new"]!["latitude"]!.GetValue<double>().Should().Be(Latitude);
        changes["location"]!["new"]!["longitude"]!.GetValue<double>().Should().Be(Longitude);
        changes.Should().NotContainKey("updatedAtUtc").And.NotContainKey("id").And.NotContainKey("description")
            .And.NotContainKey("searchVector");
    }

    [Fact]
    public async Task Register_ShouldWriteCreatedEntry_WithOwnerMembership()
    {
        // Arrange
        LoggedInUser owner = await HttpClient.RegisterAndLoginAsync(Faker);

        // Act
        Guid providerId = await RegisterAsync(owner);

        // Assert
        AuditEntry entry = (await GetEntriesAsync(providerId)).Should().ContainSingle().Subject;
        entry.Action.Should().Be(AuditAction.Created);
        entry.UserId.Should().Be(owner.UserId);
        JsonNode member = Parse(entry)["members"]!["added"]!.AsArray().Should().ContainSingle().Subject!;
        member["userId"]!.GetValue<Guid>().Should().Be(owner.UserId);
        member["role"]!.GetValue<string>().Should().Be("Owner");
    }

    [Fact]
    public async Task UpdateBasicInfo_ShouldRecordOnlyChangedFields()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        string name = UniqueName();

        // Act
        await ReadVersionAsync(await PutAsAdminAsync(providerId, "basic-info", BasicInfo(before, name)));

        // Assert
        AuditEntry entry = (await GetEntriesAsync(providerId)).Last();
        entry.Action.Should().Be(AuditAction.Updated);
        entry.UserId.Should().Be(await GetAdminIdAsync());
        JsonObject changes = Parse(entry);
        changes.Select(c => c.Key).Should().Equal("name");
        changes["name"]!["old"]!.GetValue<string>().Should().Be(before.Name);
        New(changes, "name").Should().Be(name);
    }

    [Fact]
    public async Task UpdateBasicInfo_ShouldRecordCityAndDistrict_WhenProfileMoves()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        Guid beogradId = await GetCityIdAsync(CityWithoutDistrictsSlug);

        // Act
        await ReadVersionAsync(await PutAsAdminAsync(providerId, "basic-info", new
        {
            before.Name, before.Description, before.Address, cityId = beogradId, districtId = (Guid?)null,
            latitude = 44.8125, longitude = 20.4612, before.Phone, before.Version
        }));

        // Assert
        JsonObject changes = Parse((await GetEntriesAsync(providerId)).Last());
        changes["cityId"]!["old"]!.GetValue<Guid>().Should().Be(before.CityId);
        changes["cityId"]!["new"]!.GetValue<Guid>().Should().Be(beogradId);
        changes["districtId"]!["old"]!.GetValue<Guid>().Should().Be(before.DistrictId!.Value);
        changes["districtId"]!["new"].Should().BeNull();
        changes["location"]!["new"]!["latitude"]!.GetValue<double>().Should().Be(44.8125);
    }

    [Fact]
    public async Task UpdateBasicInfo_ShouldWriteNoEntry_WhenNothingChanged()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        int count = (await GetEntriesAsync(providerId)).Count;

        // Act
        await ReadVersionAsync(await PutAsAdminAsync(providerId, "basic-info", BasicInfo(before, before.Name)));

        // Assert
        (await GetEntriesAsync(providerId)).Should().HaveCount(count);
    }

    [Fact]
    public async Task UpdateBookingPolicy_ShouldRecordOwnedValuesAsProviderProperties()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();

        // Act
        uint version = await ReadVersionAsync(await PutAsAdminAsync(
            providerId, "booking-policy", Policy(7, (await GetAsAdminAsync(providerId)).Version)));
        await ReadVersionAsync(await PutAsAdminAsync(providerId, "booking-policy", Policy(14, version)));

        // Assert
        List<AuditEntry> entries = await GetEntriesAsync(providerId);
        JsonObject first = Parse(entries[^2]);
        first["bookingPolicy.depositType"]!["old"].Should().BeNull();
        New(first, "bookingPolicy.depositType").Should().Be("None");
        first["bookingPolicy.finalChildCountDays"]!["new"]!.GetValue<int>().Should().Be(7);
        first.Should().NotContainKey("bookingPolicy.depositValue");
        JsonObject second = Parse(entries[^1]);
        second.Select(c => c.Key).Should().Equal("bookingPolicy.finalChildCountDays");
        second["bookingPolicy.finalChildCountDays"]!["old"]!.GetValue<int>().Should().Be(7);
        second["bookingPolicy.finalChildCountDays"]!["new"]!.GetValue<int>().Should().Be(14);
    }

    [Fact]
    public async Task UpdateVenueDetails_ShouldRecordNewValues_WhenSetForTheFirstTime()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();

        // Act
        await ReadVersionAsync(await PutAsAdminAsync(
            providerId, "venue-details", Details((await GetAsAdminAsync(providerId)).Version)));

        // Assert
        JsonObject changes = Parse((await GetEntriesAsync(providerId)).Last());
        changes["venueDetails.maxChildren"]!["old"].Should().BeNull();
        changes["venueDetails.maxChildren"]!["new"]!.GetValue<int>().Should().Be(30);
        changes["venueDetails.maxAge"]!["new"]!.GetValue<int>().Should().Be(10);
    }

    [Fact]
    public async Task UpdateVenueAnswers_ShouldRecordAnswersAndQuestions()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        var first = new { question = "Prvo?", answer = "Da." };
        var second = new { question = "Drugo?", answer = "Ne." };

        // Act
        uint version = await ReadVersionAsync(await PutAsAdminAsync(providerId, "venue-answers", new
        {
            ownCake = "WithFee",
            ownCakeFee = 500,
            questions = new[] { first, second },
            (await GetAsAdminAsync(providerId)).Version
        }));
        await ReadVersionAsync(await PutAsAdminAsync(providerId, "venue-answers", new
        {
            ownCake = "Free",
            questions = new[] { second },
            version
        }));

        // Assert
        List<AuditEntry> entries = await GetEntriesAsync(providerId);
        JsonObject set = Parse(entries[^2]);
        New(set, "venueAnswers.ownCake").Should().Be("WithFee");
        set["venueAnswers.ownCakeFee"]!["new"]!.GetValue<int>().Should().Be(500);
        set["questions"]!["added"]!.AsArray().Select(n => n!["question"]!.GetValue<string>()).Should().Equal("Prvo?", "Drugo?");
        JsonObject replaced = Parse(entries[^1]);
        New(replaced, "venueAnswers.ownCake").Should().Be("Free");
        replaced["venueAnswers.ownCakeFee"]!["old"]!.GetValue<int>().Should().Be(500);
        replaced["questions"]!["removed"]!.AsArray().Select(n => n!["question"]!.GetValue<string>())
            .Should().BeEquivalentTo("Prvo?", "Drugo?");
        replaced["questions"]!["added"]!.AsArray().Select(n => n!["question"]!.GetValue<string>()).Should().Equal("Drugo?");
    }

    [Fact]
    public async Task UpdateHighlights_ShouldRecordAddedAndRemovedHighlights()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();

        // Act
        uint version = await ReadVersionAsync(await PutAsAdminAsync(providerId, "highlights", new
        {
            highlights = new[] { new { icon = "trees", title = "Dvorište" }, new { icon = "snowflake", title = "Klima" } },
            (await GetAsAdminAsync(providerId)).Version
        }));
        await ReadVersionAsync(await PutAsAdminAsync(providerId, "highlights", new { highlights = Array.Empty<object>(), version }));

        // Assert
        List<AuditEntry> entries = await GetEntriesAsync(providerId);
        Parse(entries[^2])["highlights"]!["added"]!.AsArray().Select(n => n!["title"]!.GetValue<string>())
            .Should().Equal("Dvorište", "Klima");
        Parse(entries[^1])["highlights"]!["removed"]!.AsArray().Select(n => n!["title"]!.GetValue<string>())
            .Should().BeEquivalentTo("Dvorište", "Klima");
    }

    [Fact]
    public async Task UpdateExtras_ShouldRecordAddedChangedAndRemovedExtras()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();

        // Act
        uint version = await ReadVersionAsync(await PutAsAdminAsync(providerId, "extras", new
        {
            extras = new[] { new { name = "Torta", price = 5000 }, new { name = "Baloni", price = 2500 } },
            (await GetAsAdminAsync(providerId)).Version
        }));
        Guid tortaId = (await GetAsAdminAsync(providerId)).Extras[0].Id;
        version = await ReadVersionAsync(await PutAsAdminAsync(providerId, "extras", new
        {
            extras = new[] { new { id = tortaId, name = "Torta", price = 6000 } },
            version
        }));
        await ReadVersionAsync(await PutAsAdminAsync(providerId, "extras", new { extras = Array.Empty<object>(), version }));

        // Assert: a changed extra reads as its old row removed and its new row added
        List<AuditEntry> entries = await GetEntriesAsync(providerId);
        Parse(entries[^3])["extras"]!["added"]!.AsArray().Select(n => n!["name"]!.GetValue<string>())
            .Should().BeEquivalentTo("Torta", "Baloni");
        JsonNode changed = Parse(entries[^2])["extras"]!;
        changed["added"]!.AsArray().Select(n => n!["price"]!.GetValue<decimal>()).Should().Equal(6000m);
        changed["removed"]!.AsArray().Select(n => n!["name"]!.GetValue<string>()).Should().BeEquivalentTo("Torta", "Baloni");
        Parse(entries[^1])["extras"]!["removed"]!.AsArray().Select(n => n!["name"]!.GetValue<string>())
            .Should().Equal("Torta");
    }

    [Fact]
    public async Task UpdateAmenities_ShouldRecordAddedAndRemovedIds()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        List<Guid> amenityIds = await GetAmenityIdsAsync(2);

        // Act
        uint version = await ReadVersionAsync(await PutAsAdminAsync(
            providerId, "amenities", new { amenityIds, (await GetAsAdminAsync(providerId)).Version }));
        await ReadVersionAsync(await PutAsAdminAsync(
            providerId, "amenities", new { amenityIds = new[] { amenityIds[0] }, version }));

        // Assert
        List<AuditEntry> entries = await GetEntriesAsync(providerId);
        JsonObject added = Parse(entries[^2]);
        added["amenities"]!["added"]!.AsArray().Select(n => n!.GetValue<Guid>()).Should().BeEquivalentTo(amenityIds);
        added["amenities"]!.AsObject().Should().NotContainKey("removed");
        JsonObject removed = Parse(entries[^1]);
        removed["amenities"]!["removed"]!.AsArray().Select(n => n!.GetValue<Guid>()).Should().Equal(amenityIds[1]);
    }

    [Fact]
    public async Task Approve_ShouldRecordStatusChange_WithAdmin()
    {
        // Arrange
        Guid providerId = await CreateSubmittedProviderAsync();

        // Act
        await ReadVersionAsync(await AdminActionAsync(providerId, "approve", new { (await GetAsAdminAsync(providerId)).Version }));

        // Assert
        AuditEntry entry = (await GetEntriesAsync(providerId)).Last();
        entry.UserId.Should().Be(await GetAdminIdAsync());
        JsonObject changes = Parse(entry);
        changes["status"]!["old"]!.GetValue<string>().Should().Be("PendingReview");
        New(changes, "status").Should().Be("Published");
        New(changes, "reviewedAtUtc").Should().EndWith("Z");
    }

    [Fact]
    public async Task Hide_ShouldRecordHiddenFields_WithAdmin()
    {
        // Arrange
        Guid providerId = await CreateSubmittedProviderAsync();
        uint version = await ReadVersionAsync(await AdminActionAsync(
            providerId, "approve", new { (await GetAsAdminAsync(providerId)).Version }));

        // Act
        await ReadVersionAsync(await AdminActionAsync(providerId, "hide", new { reason = "Prijava roditelja", version }));

        // Assert
        AuditEntry entry = (await GetEntriesAsync(providerId)).Last();
        entry.UserId.Should().Be(await GetAdminIdAsync());
        JsonObject changes = Parse(entry);
        New(changes, "hiddenReason").Should().Be("Prijava roditelja");
        New(changes, "hiddenAtUtc").Should().EndWith("Z");
        changes.Should().NotContainKey("isBlocked");
    }

    [Fact]
    public async Task BlockAndRestore_ShouldRecordHiddenFields_WithAdmin()
    {
        // Arrange
        Guid providerId = await CreateSubmittedProviderAsync();

        // Act
        uint version = await ReadVersionAsync(await AdminActionAsync(
            providerId, "block", new { reason = "Lažni profil", (await GetAsAdminAsync(providerId)).Version }));
        await ReadVersionAsync(await AdminActionAsync(providerId, "restore", new { version }));

        // Assert
        List<AuditEntry> entries = await GetEntriesAsync(providerId);
        Guid adminId = await GetAdminIdAsync();
        JsonObject blocked = Parse(entries[^2]);
        JsonObject restored = Parse(entries[^1]);
        entries[^2].UserId.Should().Be(adminId);
        entries[^1].UserId.Should().Be(adminId);
        New(blocked, "hiddenReason").Should().Be("Lažni profil");
        blocked["isBlocked"]!["new"]!.GetValue<bool>().Should().BeTrue();
        restored["hiddenReason"]!["old"]!.GetValue<string>().Should().Be("Lažni profil");
        restored["isBlocked"]!["new"]!.GetValue<bool>().Should().BeFalse();
    }

    [Fact]
    public async Task RequestChanges_ShouldRecordReviewNotes()
    {
        // Arrange
        Guid providerId = await CreateSubmittedProviderAsync();

        // Act
        await ReadVersionAsync(await AdminActionAsync(
            providerId, "request-changes", new { notes = "Dodajte opis", (await GetAsAdminAsync(providerId)).Version }));

        // Assert
        JsonObject changes = Parse((await GetEntriesAsync(providerId)).Last());
        changes["reviewNotes"]!["old"].Should().BeNull();
        New(changes, "reviewNotes").Should().Be("Dodajte opis");
        New(changes, "status").Should().Be("ChangesRequested");
    }

    [Fact]
    public async Task Update_ShouldWriteNoEntry_WhenVersionIsStale()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        ProviderForEditingResponse before = await GetAsAdminAsync(providerId);
        await ReadVersionAsync(await PutAsAdminAsync(providerId, "basic-info", BasicInfo(before, UniqueName())));
        int count = (await GetEntriesAsync(providerId)).Count;

        // Act
        HttpResponseMessage response = await PutAsAdminAsync(providerId, "basic-info", BasicInfo(before, UniqueName()));

        // Assert
        await ShouldFailWith(response, HttpStatusCode.Conflict, ProviderErrors.ConcurrencyConflict.Code);
        (await GetEntriesAsync(providerId)).Should().HaveCount(count);
    }

    [Fact]
    public async Task SaveOutsideRequest_ShouldStoreNullUser_AndRecordAddedMember()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        LoggedInUser user = await HttpClient.RegisterAndLoginAsync(Faker);
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        Provider provider = await context.Providers.SingleAsync(p => p.Id == providerId);
        provider.AddMember(user.UserId, ProviderMemberRole.Owner, DateTime.UtcNow).IsSuccess.Should().BeTrue();

        // Act
        await context.SaveChangesAsync();

        // Assert
        AuditEntry entry = (await GetEntriesAsync(providerId)).Last();
        entry.Action.Should().Be(AuditAction.Updated);
        entry.UserId.Should().BeNull();
        JsonNode member = Parse(entry)["members"]!["added"]!.AsArray().Should().ContainSingle().Subject!;
        member["userId"]!.GetValue<Guid>().Should().Be(user.UserId);
    }

    [Fact]
    public async Task RemoveMember_ShouldRecordRemovedMember()
    {
        // Arrange
        LoggedInUser owner = await HttpClient.RegisterAndLoginAsync(Faker);
        LoggedInUser coOwner = await HttpClient.RegisterAndLoginAsync(Faker);
        Guid providerId = await RegisterAsync(owner);
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        Provider provider = await context.Providers.SingleAsync(p => p.Id == providerId);
        provider.AddMember(coOwner.UserId, ProviderMemberRole.Owner, DateTime.UtcNow).IsSuccess.Should().BeTrue();
        await context.SaveChangesAsync();

        // Act
        provider.RemoveMember(owner.UserId, DateTime.UtcNow).IsSuccess.Should().BeTrue();
        await context.SaveChangesAsync();

        // Assert
        JsonObject changes = Parse((await GetEntriesAsync(providerId)).Last());
        changes["members"]!.AsObject().Should().NotContainKey("added");
        JsonNode member = changes["members"]!["removed"]!.AsArray().Should().ContainSingle().Subject!;
        member["userId"]!.GetValue<Guid>().Should().Be(owner.UserId);
    }

    [Fact]
    public async Task SavesInOneTransaction_ShouldRollBackTheirEntriesTogether()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        int count = (await GetEntriesAsync(providerId)).Count;
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        Provider provider = await context.Providers.SingleAsync(p => p.Id == providerId);

        // Act
        await using (IDbContextTransaction transaction = await context.Database.BeginTransactionAsync())
        {
            provider.Block("Provera", DateTime.UtcNow).IsSuccess.Should().BeTrue();
            await context.SaveChangesAsync();
            provider.Restore(DateTime.UtcNow).IsSuccess.Should().BeTrue();
            await context.SaveChangesAsync();
            (await context.AuditEntries.CountAsync(e => e.EntityId == providerId)).Should().Be(count + 2);
            await transaction.RollbackAsync();
        }

        // Assert
        (await GetEntriesAsync(providerId)).Should().HaveCount(count);
    }

    [Fact]
    public async Task FailedSave_ShouldNotLeaveEntriesForTheNextSave()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        int count = (await GetEntriesAsync(providerId)).Count;
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        Provider provider = await context.Providers.SingleAsync(p => p.Id == providerId);
        provider.Block("Provera", DateTime.UtcNow).IsSuccess.Should().BeTrue();
        context.Entry(provider).Property<uint>("Version").OriginalValue = 0;

        // Act
        Func<Task> failedSave = () => context.SaveChangesAsync();
        await failedSave.Should().ThrowAsync<DbUpdateConcurrencyException>();
        context.Entry(provider).State = EntityState.Detached;
        await context.SaveChangesAsync();

        // Assert
        (await GetEntriesAsync(providerId)).Should().HaveCount(count);
    }

    [Fact]
    public async Task Delete_ShouldWriteDeletedEntry_WithOldValues()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        List<Guid> amenityIds = await GetAmenityIdsAsync(1);
        await ReadVersionAsync(await PutAsAdminAsync(
            providerId, "amenities", new { amenityIds, (await GetAsAdminAsync(providerId)).Version }));
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        Provider provider = await context.Providers.SingleAsync(p => p.Id == providerId);
        string name = provider.Name;

        // Act
        context.Providers.Remove(provider);
        await context.SaveChangesAsync();

        // Assert
        AuditEntry entry = (await GetEntriesAsync(providerId)).Last();
        entry.Action.Should().Be(AuditAction.Deleted);
        JsonObject changes = Parse(entry);
        changes["name"]!["old"]!.GetValue<string>().Should().Be(name);
        changes["name"]!.AsObject().Should().NotContainKey("new");
        changes["amenities"]!["removed"]!.AsArray().Select(n => n!.GetValue<Guid>()).Should().Equal(amenityIds);
    }

    [Fact]
    public async Task AuditEntries_ShouldStoreChangesAsJsonb_WithHistoryIndexes()
    {
        // Act
        string type = await DbContext.Database.SqlQuery<string>($"""
            SELECT data_type AS "Value" FROM information_schema.columns
            WHERE table_name = 'audit_entries' AND column_name = 'changes'
            """).SingleAsync();
        List<string> indexes = await DbContext.Database.SqlQuery<string>($"""
            SELECT indexname AS "Value" FROM pg_indexes WHERE tablename = 'audit_entries'
            """).ToListAsync();

        // Assert
        type.Should().Be("jsonb");
        indexes.Should().Contain([
            "ix_audit_entries_entity_type_entity_id_occurred_at_utc",
            "ix_audit_entries_user_id_occurred_at_utc"
        ]);
    }

    private Task<List<AuditEntry>> GetEntriesAsync(Guid providerId) =>
        DbContext.AuditEntries.AsNoTracking()
            .Where(e => e.EntityId == providerId)
            .OrderBy(e => e.OccurredAtUtc).ThenBy(e => e.Id)
            .ToListAsync();

    private Task<Guid> GetAdminIdAsync()
    {
        string email = _factory.Services.GetRequiredService<IConfiguration>()["Seed:AdminEmail"]!;

        return DbContext.Users.AsNoTracking().Where(u => u.Email == email).Select(u => u.Id).SingleAsync();
    }

    private async Task<Guid> RegisterAsync(LoggedInUser owner)
    {
        District district = await GetNoviSadDistrictAsync();
        HttpResponseMessage response = await SendAsync(HttpMethod.Post, "providers", new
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
        response.StatusCode.Should().Be(HttpStatusCode.Created);

        return (await response.Content.ReadFromJsonAsync<IdResponse>(JsonOptions))!.Id;
    }

    private async Task<Guid> CreateSubmittedProviderAsync()
    {
        Guid providerId = await CreateProviderAsync();
        uint version = await ReadVersionAsync(await PutAsAdminAsync(
            providerId, "venue-details", Details((await GetAsAdminAsync(providerId)).Version)));
        await ReadVersionAsync(await PutAsAdminAsync(providerId, "booking-policy", Policy(7, version)));
        await AddOfferingAsync(providerId);
        version = await AddPhotosAsync(providerId);
        await ReadVersionAsync(await SendAsync(
            HttpMethod.Post, $"providers/{providerId}/submit", new { version }, await AdminTokenAsync()));

        return providerId;
    }

    private async Task<HttpResponseMessage> AdminActionAsync(Guid providerId, string action, object request) =>
        await SendAsync(HttpMethod.Post, $"admin/providers/{providerId}/{action}", request, await AdminTokenAsync());

    private static JsonObject Parse(AuditEntry entry) => JsonNode.Parse(entry.Changes)!.AsObject();

    private static string New(JsonObject changes, string path) => changes[path]!["new"]!.GetValue<string>();

    private static object BasicInfo(ProviderForEditingResponse current, string name) => new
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
    };

    private static object Policy(int finalChildCountDays, uint version) => new
    {
        depositType = DepositType.None,
        finalChildCountDays,
        version
    };

    private static object Details(uint version) => new
    {
        maxChildren = 30,
        minAge = 3,
        maxAge = 10,
        version
    };

    private sealed record IdResponse(Guid Id);
}
