using System.Net;
using System.Net.Http.Json;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using AwesomeAssertions;
using KidsPartyVenue.Application.Providers.GetProviderForEditing;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Cities;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Infrastructure.Database;
using KidsPartyVenue.Infrastructure.Outbox;
using KidsPartyVenue.IntegrationTests.Abstractions;
using KidsPartyVenue.IntegrationTests.Providers;
using KidsPartyVenue.IntegrationTests.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Outbox;

public sealed class OutboxTests(IntegrationTestWebAppFactory factory) : ProviderEditorTestBase(factory)
{
    private readonly IntegrationTestWebAppFactory _factory = factory;

    private static readonly List<Type> DomainEventTypes = typeof(IDomainEvent).Assembly.GetTypes()
        .Where(type => type.IsClass && type.IsAssignableTo(typeof(IDomainEvent)))
        .ToList();

    public static TheoryData<Type> EventTypes => new(DomainEventTypes);

    [Fact]
    public async Task AdminDecisions_ShouldEachWriteOneMessage_AndOwnerActionsNone()
    {
        // Arrange
        LoggedInUser owner = await HttpClient.RegisterAndLoginAsync(Faker);
        await ConfirmEmailAsync(owner);
        Guid providerId = await RegisterCompleteProviderAsync(owner);

        // Act
        await SubmitAsync(providerId, owner);
        await DecideAsync(providerId, "request-changes", new { notes = " Dodajte još slika, šta god ", version = await VersionAsync(providerId) });
        await SubmitAsync(providerId, owner);
        await DecideAsync(providerId, "approve", new { version = await VersionAsync(providerId) });
        await RenameAsync(providerId, owner);
        await DecideAsync(providerId, "return-changes", new { comment = "Имя не подходит", version = await VersionAsync(providerId) });
        await RenameAsync(providerId, owner);
        await DecideAsync(providerId, "approve-changes", new { version = await VersionAsync(providerId) });
        await DecideAsync(providerId, "hide", new { reason = "Prijava roditelja", version = await VersionAsync(providerId) });
        await DecideAsync(providerId, "restore", new { version = await VersionAsync(providerId) });
        await DecideAsync(providerId, "block", new { reason = "Lažni \"profil\"", version = await VersionAsync(providerId) });
        await DecideAsync(providerId, "restore", new { version = await VersionAsync(providerId) });

        // Assert
        List<OutboxMessage> messages = await GetMessagesAsync(providerId);
        messages.Should().HaveCount(8);
        List<IDomainEvent> events = messages.Select(m => DomainEventSerializer.Deserialize(m.Type, m.Content)).ToList();
        events.Should().Equal(
            new ProviderChangesRequestedDomainEvent(providerId, "Dodajte još slika, šta god", events[0].OccurredAtUtc),
            new ProviderApprovedDomainEvent(providerId, events[1].OccurredAtUtc),
            new ProviderPendingChangesReturnedDomainEvent(providerId, "Имя не подходит", events[2].OccurredAtUtc),
            new ProviderPendingChangesApprovedDomainEvent(providerId, events[3].OccurredAtUtc),
            new ProviderHiddenDomainEvent(providerId, "Prijava roditelja", events[4].OccurredAtUtc),
            new ProviderRestoredDomainEvent(providerId, false, events[5].OccurredAtUtc),
            new ProviderBlockedDomainEvent(providerId, "Lažni \"profil\"", events[6].OccurredAtUtc),
            new ProviderRestoredDomainEvent(providerId, true, events[7].OccurredAtUtc));

        // The database keeps microseconds, the JSON the full precision
        messages.Should().AllSatisfy(m => m.OccurredAtUtc.Should().BeCloseTo(
            DomainEventSerializer.Deserialize(m.Type, m.Content).OccurredAtUtc, TimeSpan.FromMicroseconds(1)));

        messages[6].Type.Should().Be("ProviderBlockedDomainEvent");
        JsonNode.Parse(messages[6].Content)!.AsObject().Select(p => p.Key)
            .Should().BeEquivalentTo("providerId", "reason", "occurredAtUtc");
    }

    [Fact]
    public async Task RejectedDecision_ShouldWriteNoMessage()
    {
        // Arrange: a draft can't be approved
        Guid providerId = await CreateProviderAsync();

        // Act
        HttpResponseMessage response = await AdminActionAsync(providerId, "approve", new { version = await VersionAsync(providerId) });

        // Assert
        response.IsSuccessStatusCode.Should().BeFalse();
        (await GetMessagesAsync(providerId)).Should().BeEmpty();
    }

    [Fact]
    public async Task Decision_ShouldWriteNoMessage_WhenVersionIsStale()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        uint stale = await VersionAsync(providerId);
        await DecideAsync(providerId, "block", new { reason = "Provera", version = stale });

        // Act
        HttpResponseMessage response = await AdminActionAsync(providerId, "restore", new { version = stale });

        // Assert
        await ShouldFailWith(response, HttpStatusCode.Conflict, ProviderErrors.ConcurrencyConflict.Code);
        (await GetMessagesAsync(providerId)).Should().ContainSingle();
    }

    [Theory]
    [MemberData(nameof(EventTypes))]
    public void Deserialize_ShouldReturnEqualEvent_ForEveryEventType(Type eventType)
    {
        // Arrange
        IDomainEvent domainEvent = CreateSample(eventType);

        // Act
        IDomainEvent read = DomainEventSerializer.Deserialize(
            DomainEventSerializer.GetTypeName(domainEvent), DomainEventSerializer.Serialize(domainEvent));

        // Assert
        read.Should().BeOfType(eventType);
        read.Should().Be(domainEvent);
    }

    [Fact]
    public void EventTypes_ShouldHaveUniqueNames_ThatFitTheColumn()
    {
        // Act
        List<string> names = DomainEventTypes.Select(type => type.Name).ToList();

        // Assert
        names.Should().NotBeEmpty().And.OnlyHaveUniqueItems();
        names.Should().AllSatisfy(name => name.Length.Should().BeLessThanOrEqualTo(OutboxMessage.TypeMaxLength));
    }

    [Theory]
    [InlineData("NoSuchDomainEvent", "{}")]
    [InlineData(nameof(ProviderBlockedDomainEvent), "{}")]
    [InlineData(nameof(ProviderBlockedDomainEvent), "null")]
    public void Deserialize_ShouldThrowJsonException_WhenMessageCannotBeRead(string type, string content)
    {
        // Act
        Action act = () => DomainEventSerializer.Deserialize(type, content);

        // Assert
        act.Should().Throw<JsonException>();
    }

    [Fact]
    public async Task Save_ShouldWriteEveryEventOnce_AndClearThem()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        Provider provider = await context.Providers.SingleAsync(p => p.Id == providerId);
        provider.Block("Provera", DateTime.UtcNow).IsSuccess.Should().BeTrue();
        provider.Restore(DateTime.UtcNow.AddSeconds(1)).IsSuccess.Should().BeTrue();

        // Act
        await context.SaveChangesAsync();
        await context.SaveChangesAsync();

        // Assert
        provider.DomainEvents.Should().BeEmpty();
        (await GetMessagesAsync(providerId)).Select(m => m.Type)
            .Should().Equal(nameof(ProviderBlockedDomainEvent), nameof(ProviderRestoredDomainEvent));
    }

    [Fact]
    public async Task SynchronousSave_ShouldWriteMessage()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        Provider provider = await context.Providers.SingleAsync(p => p.Id == providerId);
        provider.Block("Provera", DateTime.UtcNow).IsSuccess.Should().BeTrue();

        // Act
        context.SaveChanges();

        // Assert
        provider.DomainEvents.Should().BeEmpty();
        (await GetMessagesAsync(providerId)).Should().ContainSingle();
    }

    [Fact]
    public async Task RolledBackTransaction_ShouldLeaveNoMessages()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        Provider provider = await context.Providers.SingleAsync(p => p.Id == providerId);
        int countInside;

        // Act
        await using (IDbContextTransaction transaction = await context.Database.BeginTransactionAsync())
        {
            provider.Block("Provera", DateTime.UtcNow).IsSuccess.Should().BeTrue();
            await context.SaveChangesAsync();
            countInside = await MessagesOf(context, providerId).CountAsync();
            await transaction.RollbackAsync();
        }

        // Assert
        countInside.Should().Be(1);
        (await GetMessagesAsync(providerId)).Should().BeEmpty();
    }

    [Fact]
    public async Task ConcurrencyConflict_ShouldKeepEvents_ForASuccessfulRetry()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        Provider provider = await context.Providers.SingleAsync(p => p.Id == providerId);
        uint version = context.Entry(provider).Property<uint>("Version").CurrentValue;
        provider.Block("Provera", DateTime.UtcNow).IsSuccess.Should().BeTrue();
        context.Entry(provider).Property<uint>("Version").OriginalValue = 0;

        // Act
        Func<Task> failedSave = () => context.SaveChangesAsync();
        await failedSave.Should().ThrowAsync<DbUpdateConcurrencyException>();
        int eventsAfterFailure = provider.DomainEvents.Count;
        int messagesAfterFailure = (await GetMessagesAsync(providerId)).Count;
        context.Entry(provider).Property<uint>("Version").OriginalValue = version;
        await context.SaveChangesAsync();

        // Assert
        eventsAfterFailure.Should().Be(1);
        messagesAfterFailure.Should().Be(0);
        provider.DomainEvents.Should().BeEmpty();
        (await GetMessagesAsync(providerId)).Should().ContainSingle();
    }

    [Fact]
    public async Task ConstraintViolation_ShouldKeepEvents_ForASuccessfulRetry()
    {
        // Arrange: a second row with an existing key breaks the same save
        Guid providerId = await CreateProviderAsync();
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        Provider provider = await context.Providers.SingleAsync(p => p.Id == providerId);
        provider.Block("Provera", DateTime.UtcNow).IsSuccess.Should().BeTrue();
        await context.SaveChangesAsync();
        OutboxMessage existing = (await GetMessagesAsync(providerId)).Single();
        context.ChangeTracker.Clear();
        provider = await context.Providers.SingleAsync(p => p.Id == providerId);
        provider.Restore(DateTime.UtcNow).IsSuccess.Should().BeTrue();
        context.Add(existing);

        // Act
        Func<Task> failedSave = () => context.SaveChangesAsync();
        await failedSave.Should().ThrowAsync<DbUpdateException>();
        context.Entry(existing).State = EntityState.Detached;
        await context.SaveChangesAsync();

        // Assert
        (await GetMessagesAsync(providerId)).Select(m => m.Type)
            .Should().Equal(nameof(ProviderBlockedDomainEvent), nameof(ProviderRestoredDomainEvent));
    }

    [Fact]
    public async Task DeletedEntity_ShouldStillWriteItsEvents()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        Provider provider = await context.Providers.SingleAsync(p => p.Id == providerId);
        provider.Block("Provera", DateTime.UtcNow).IsSuccess.Should().BeTrue();
        context.Providers.Remove(provider);

        // Act
        await context.SaveChangesAsync();

        // Assert
        provider.DomainEvents.Should().BeEmpty();
        (await GetMessagesAsync(providerId)).Should().ContainSingle();
    }

    [Fact]
    public async Task OutboxMessages_ShouldNotBeAudited_AndStoreContentAsJsonb()
    {
        // Arrange
        Guid providerId = await CreateProviderAsync();
        int auditCount = await DbContext.AuditEntries.CountAsync(e => e.EntityId == providerId);

        // Act
        await DecideAsync(providerId, "block", new { reason = "Provera", version = await VersionAsync(providerId) });

        // Assert
        (await DbContext.AuditEntries.CountAsync(e => e.EntityId == providerId)).Should().Be(auditCount + 1);
        (await DbContext.AuditEntries.AnyAsync(e => e.EntityType == nameof(OutboxMessage))).Should().BeFalse();
        string type = await DbContext.Database.SqlQuery<string>($"""
            SELECT data_type AS "Value" FROM information_schema.columns
            WHERE table_name = 'outbox_messages' AND column_name = 'content'
            """).SingleAsync();
        type.Should().Be("jsonb");
    }

    private static IQueryable<OutboxMessage> MessagesOf(KidsPartyVenueDbContext context, Guid providerId)
    {
        string filter = JsonSerializer.Serialize(new { providerId });

        return context.OutboxMessages.AsNoTracking()
            .Where(m => EF.Functions.JsonContains(m.Content, filter))
            .OrderBy(m => m.OccurredAtUtc);
    }

    private Task<List<OutboxMessage>> GetMessagesAsync(Guid providerId) => MessagesOf(DbContext, providerId).ToListAsync();

    private async Task<uint> VersionAsync(Guid providerId) => (await GetAsAdminAsync(providerId)).Version;

    private async Task<HttpResponseMessage> AdminActionAsync(Guid providerId, string action, object request) =>
        await SendAsync(HttpMethod.Post, $"admin/providers/{providerId}/{action}", request, await AdminTokenAsync());

    private async Task DecideAsync(Guid providerId, string action, object request) =>
        await ReadVersionAsync(await AdminActionAsync(providerId, action, request));

    private async Task SubmitAsync(Guid providerId, LoggedInUser owner) =>
        await ReadVersionAsync(await SendAsync(
            HttpMethod.Post, $"providers/{providerId}/submit", new { version = await VersionAsync(providerId) }, owner.AccessToken));

    private async Task RenameAsync(Guid providerId, LoggedInUser owner)
    {
        ProviderForEditingResponse current = await GetAsAdminAsync(providerId);
        await ReadVersionAsync(await SendAsync(HttpMethod.Put, $"providers/{providerId}/basic-info", new
        {
            name = UniqueName(),
            current.Description,
            current.Address,
            current.CityId,
            current.DistrictId,
            current.Latitude,
            current.Longitude,
            current.Phone,
            current.Version
        }, owner.AccessToken));
    }

    /// <summary>A Draft venue with everything a review needs, registered by its owner.</summary>
    private async Task<Guid> RegisterCompleteProviderAsync(LoggedInUser owner)
    {
        District district = await GetNoviSadDistrictAsync();
        HttpResponseMessage response = await SendAsync(HttpMethod.Post, "providers", new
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
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        Guid providerId = (await response.Content.ReadFromJsonAsync<IdResponse>(JsonOptions))!.Id;

        uint version = await ReadVersionAsync(await SendAsync(
            HttpMethod.Put, $"providers/{providerId}/venue-details",
            new { maxChildren = 30, minAge = 3, maxAge = 10, version = await VersionAsync(providerId) }, owner.AccessToken));
        await ReadVersionAsync(await SendAsync(
            HttpMethod.Put, $"providers/{providerId}/booking-policy",
            new { depositType = DepositType.None, finalChildCountDays = 7, version }, owner.AccessToken));
        await AddOfferingAsync(providerId, owner.AccessToken);
        await AddPhotosAsync(providerId);

        return providerId;
    }

    /// <summary>An event with a non-default value for every constructor parameter. A new parameter type is added here.</summary>
    private static IDomainEvent CreateSample(Type eventType)
    {
        ConstructorInfo constructor = eventType.GetConstructors().Single();
        object[] arguments = constructor.GetParameters().Select(parameter => parameter.ParameterType switch
        {
            Type type when type == typeof(Guid) => (object)Guid.CreateVersion7(),
            Type type when type == typeof(string) => "Šta je „ovo“? Ђурђевдан <b>&</b>",
            Type type when type == typeof(bool) => true,
            Type type when type == typeof(DateTime) => new DateTime(2026, 12, 28, 13, 44, 43, DateTimeKind.Utc).AddTicks(1234567),
            Type type => throw new NotSupportedException($"Add a sample value for {type}.")
        }).ToArray();

        return (IDomainEvent)constructor.Invoke(arguments);
    }

    private sealed record IdResponse(Guid Id);
}
