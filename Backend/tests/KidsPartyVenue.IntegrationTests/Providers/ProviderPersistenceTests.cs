using System.Data.Common;
using AwesomeAssertions;
using Dapper;
using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Data;
using KidsPartyVenue.Application.Exceptions;
using KidsPartyVenue.Domain.Amenities;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Cities;
using KidsPartyVenue.Domain.Geography;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Phones;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;
using KidsPartyVenue.Infrastructure.Database;
using KidsPartyVenue.Infrastructure.Identity;
using KidsPartyVenue.IntegrationTests.Abstractions;
using KidsPartyVenue.IntegrationTests.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace KidsPartyVenue.IntegrationTests.Providers;

public sealed class ProviderPersistenceTests(IntegrationTestWebAppFactory factory) : BaseIntegrationTest(factory)
{
    private const string UniqueViolation = "23505";
    private const string ForeignKeyViolation = "23503";
    private const string RestrictViolation = "23001";
    private const string CheckViolation = "23514";

    // Beograd has no districts in the seed, so a provider there needs none
    private const string CityWithoutDistrictsSlug = "beograd";

    private readonly IntegrationTestWebAppFactory _factory = factory;

    [Fact]
    public void Model_ShouldMatchMigrations_WhenEntitiesCarryDomainEvents()
    {
        // Act
        bool hasPendingChanges = DbContext.Database.HasPendingModelChanges();

        // Assert
        hasPendingChanges.Should().BeFalse();
    }

    [Fact]
    public async Task Insert_ShouldStoreEveryField_WhenProviderIsSaved()
    {
        // Arrange
        District district = await GetNoviSadDistrictAsync();
        Provider provider = Provider.Create(
            UniqueSlug(), Faker.Company.CompanyName(), ProviderCategory.Venue, Faker.Lorem.Paragraph(), Faker.Address.StreetAddress(),
            district.CityId, district, cityHasDistricts: true, GeoCoordinate.Create(45.2389, 19.8441).Value,
            PhoneNumber.Create("064 123 4567").Value, isClaimed: true, UtcNowInMicroseconds()).Value;

        // Act
        await SaveAsync(provider);

        // Assert: read in a new scope, so the provider comes from the database and not the change tracker
        using IServiceScope scope = _factory.Services.CreateScope();
        Provider? saved = await scope.ServiceProvider.GetRequiredService<IProviderRepository>()
            .GetByIdAsync(provider.Id, CancellationToken.None);
        saved.Should().NotBeNull();
        saved.Should().BeEquivalentTo(provider);
        saved!.Phone!.Value.Should().Be("+381641234567");
    }

    [Fact]
    public async Task Insert_ShouldStoreNulls_WhenOptionalFieldsAreMissing()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());

        // Act
        await SaveAsync(provider);

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.DistrictId.Should().BeNull();
        saved.Phone.Should().BeNull();
        saved.ClaimedAtUtc.Should().BeNull();
        saved.HiddenAtUtc.Should().BeNull();
        saved.IsBlocked.Should().BeFalse();
        saved.Status.Should().Be(ProviderStatus.Draft);
    }

    [Fact]
    public async Task Insert_ShouldFail_WhenSlugIsTaken()
    {
        // Arrange
        string slug = UniqueSlug();
        await SaveAsync(await CreateInCityWithoutDistrictsAsync(slug));
        Provider duplicate = await CreateInCityWithoutDistrictsAsync(slug);

        // Act
        Func<Task> act = () => SaveAsync(duplicate);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, UniqueViolation);
        error.ConstraintName.Should().Be("ix_providers_slug");
    }

    [Fact]
    public async Task Insert_ShouldFail_WhenCityDoesNotExist()
    {
        // Arrange
        Provider provider = Provider.Create(
            UniqueSlug(), Faker.Company.CompanyName(), ProviderCategory.Venue, null, Faker.Address.StreetAddress(),
            Guid.CreateVersion7(), null, cityHasDistricts: false, GeoCoordinate.Create(44.8125, 20.4612).Value,
            null, isClaimed: false, DateTime.UtcNow).Value;

        // Act
        Func<Task> act = () => SaveAsync(provider);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, ForeignKeyViolation);
        error.ConstraintName.Should().Be("fk_providers_cities_city_id");
    }

    [Fact]
    public async Task Insert_ShouldFail_WhenDistrictDoesNotExist()
    {
        // Arrange
        City city = await DbContext.Cities.AsNoTracking().SingleAsync(c => c.Slug == CityWithoutDistrictsSlug);
        District unknown = District.Create(city.Id, "nepostojeci", city.Name, city.Center).Value;
        Provider provider = Provider.Create(
            UniqueSlug(), Faker.Company.CompanyName(), ProviderCategory.Venue, null, Faker.Address.StreetAddress(),
            city.Id, unknown, cityHasDistricts: true, GeoCoordinate.Create(44.8125, 20.4612).Value,
            null, isClaimed: false, DateTime.UtcNow).Value;

        // Act
        Func<Task> act = () => SaveAsync(provider);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, ForeignKeyViolation);
        error.ConstraintName.Should().Be("fk_providers_districts_district_id");
    }

    [Fact]
    public async Task DeleteCity_ShouldFail_WhenAProviderUsesIt()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        await SaveAsync(provider);

        // Act
        Func<Task> act = () => DeleteInRolledBackTransactionAsync("DELETE FROM cities WHERE id = {0}", provider.CityId);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, RestrictViolation);
        error.ConstraintName.Should().Be("fk_providers_cities_city_id");
    }

    [Fact]
    public async Task DeleteDistrict_ShouldFail_WhenAProviderUsesIt()
    {
        // Arrange
        District district = await GetNoviSadDistrictAsync();
        Provider provider = Provider.Create(
            UniqueSlug(), Faker.Company.CompanyName(), ProviderCategory.Venue, null, Faker.Address.StreetAddress(),
            district.CityId, district, cityHasDistricts: true, GeoCoordinate.Create(45.2389, 19.8441).Value,
            null, isClaimed: false, DateTime.UtcNow).Value;
        await SaveAsync(provider);

        // Act
        Func<Task> act = () => DeleteInRolledBackTransactionAsync("DELETE FROM districts WHERE id = {0}", district.Id);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, RestrictViolation);
        error.ConstraintName.Should().Be("fk_providers_districts_district_id");
    }

    [Fact]
    public async Task Location_ShouldBeFoundByRadiusInMeters()
    {
        // Arrange: about 10 km apart, north to south
        GeoCoordinate point = GeoCoordinate.Create(44.8125, 20.4612).Value;
        Provider near = await CreateInCityWithoutDistrictsAsync(UniqueSlug(), point);
        Provider far = await CreateInCityWithoutDistrictsAsync(UniqueSlug(), GeoCoordinate.Create(44.9025, 20.4612).Value);
        await SaveAsync(near, far);

        // Act
        using IServiceScope scope = _factory.Services.CreateScope();
        await using DbConnection connection = await scope.ServiceProvider.GetRequiredService<IDbConnectionFactory>()
            .OpenConnectionAsync();
        IEnumerable<Guid> found = await connection.QueryAsync<Guid>(
            """
            SELECT id
            FROM providers
            WHERE id = ANY(@Ids)
              AND ST_DWithin(location, ST_MakePoint(@Lng, @Lat)::geography, @Meters)
            """,
            new { Ids = new[] { near.Id, far.Id }, Lng = point.Longitude, Lat = point.Latitude, Meters = 1000 });

        // Assert
        found.Should().Equal(near.Id);
    }

    [Fact]
    public async Task Location_ShouldHaveAGistIndex()
    {
        // Act
        using IServiceScope scope = _factory.Services.CreateScope();
        await using DbConnection connection = await scope.ServiceProvider.GetRequiredService<IDbConnectionFactory>()
            .OpenConnectionAsync();
        string? definition = await connection.QuerySingleOrDefaultAsync<string>(
            "SELECT indexdef FROM pg_indexes WHERE tablename = 'providers' AND indexname = 'ix_providers_location'");

        // Assert
        definition.Should().Contain("USING gist (location)");
    }

    [Theory]
    [InlineData(DepositType.None, null, null, 0)]
    [InlineData(DepositType.Percentage, 30, 3, 7)]
    [InlineData(DepositType.FixedAmount, 5000, 5, 14)]
    public async Task BookingPolicy_ShouldBeStored_WhenItIsSet(
        DepositType depositType, int? depositValue, int? depositDueDays, int finalChildCountDays)
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        BookingPolicy policy = BookingPolicy.Create(depositType, depositValue, depositDueDays, finalChildCountDays).Value;
        provider.ChangeBookingPolicy(policy, DateTime.UtcNow);

        // Act
        await SaveAsync(provider);

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.BookingPolicy.Should().Be(policy);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ChangeBookingPolicy_ShouldBeStored_WhenProviderIsLoadedFromDatabase(bool hadPolicy)
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        if (hadPolicy)
        {
            provider.ChangeBookingPolicy(BookingPolicy.Create(DepositType.None, null, null, 7).Value, DateTime.UtcNow);
        }

        await SaveAsync(provider);
        BookingPolicy policy = BookingPolicy.Create(DepositType.FixedAmount, 5000, 5, 14).Value;

        // Act: load tracked in a new scope and replace the policy, as the 1.9 command will
        using (IServiceScope scope = _factory.Services.CreateScope())
        {
            Provider loaded = (await scope.ServiceProvider.GetRequiredService<IProviderRepository>()
                .GetByIdAsync(provider.Id, CancellationToken.None))!;
            loaded.ChangeBookingPolicy(policy, DateTime.UtcNow);
            await scope.ServiceProvider.GetRequiredService<IUnitOfWork>().SaveChangesAsync();
        }

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.BookingPolicy.Should().Be(policy);
    }

    [Fact]
    public async Task BookingPolicy_ShouldBeNull_WhenItIsNotSet()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());

        // Act
        await SaveAsync(provider);

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.BookingPolicy.Should().BeNull();
    }

    [Theory]
    [InlineData("None", 10, null, 7)]
    [InlineData("None", null, 3, 7)]
    [InlineData("Percentage", null, null, 7)]
    [InlineData("FixedAmount", 5000, null, 7)]
    public async Task BookingPolicy_ShouldBeRejected_WhenDepositColumnsDoNotMatchType(
        string depositType, int? depositValue, int? depositDueDays, int finalChildCountDays)
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        await SaveAsync(provider);

        // Act
        Func<Task> act = () => UpdateBookingPolicyAsync(
            provider.Id, depositType, depositValue, depositDueDays, finalChildCountDays);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, CheckViolation);
        error.ConstraintName.Should().Be("ck_providers_booking_deposit");
    }

    [Theory]
    [InlineData(null, 7)]
    [InlineData("None", null)]
    public async Task BookingPolicy_ShouldBeRejected_WhenItIsIncomplete(string? depositType, int? finalChildCountDays)
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        await SaveAsync(provider);

        // Act
        Func<Task> act = () => UpdateBookingPolicyAsync(provider.Id, depositType, null, null, finalChildCountDays);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, CheckViolation);
        error.ConstraintName.Should().Be("ck_providers_booking_policy_complete");
    }

    [Theory]
    [InlineData(20)]
    [InlineData(0)]
    [InlineData(null)]
    public async Task VenueDetails_ShouldBeStored_WhenTheyAreSet(int? maxAdults)
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        VenueDetails details = VenueDetails.Create(
            30, maxAdults, 3, 10).Value;
        provider.ChangeVenueDetails(details, DateTime.UtcNow);

        // Act
        await SaveAsync(provider);

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.VenueDetails.Should().Be(details);
    }

    [Fact]
    public async Task VenueDetails_ShouldBeNull_WhenTheyAreNotSet()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());

        // Act
        await SaveAsync(provider);

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.VenueDetails.Should().BeNull();
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ChangeVenueDetails_ShouldBeStored_WhenProviderIsLoadedFromDatabase(bool hadDetails)
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        if (hadDetails)
        {
            provider.ChangeVenueDetails(
                VenueDetails.Create(
                    20, null, 2, 8).Value,
                DateTime.UtcNow);
        }

        await SaveAsync(provider);
        VenueDetails details = VenueDetails.Create(
            40, 30, 4, 12).Value;

        // Act: load tracked in a new scope and replace the details, as the 1.9 command will
        using (IServiceScope scope = _factory.Services.CreateScope())
        {
            Provider loaded = (await scope.ServiceProvider.GetRequiredService<IProviderRepository>()
                .GetByIdAsync(provider.Id, CancellationToken.None))!;
            loaded.ChangeVenueDetails(details, DateTime.UtcNow);
            await scope.ServiceProvider.GetRequiredService<IUnitOfWork>().SaveChangesAsync();
        }

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.VenueDetails.Should().Be(details);
    }

    [Theory]
    [InlineData(null, 3, 10)]
    [InlineData(30, null, 10)]
    [InlineData(30, 3, null)]
    public async Task VenueDetails_ShouldBeRejected_WhenTheyAreIncomplete(int? maxChildren, int? minAge, int? maxAge)
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        await SaveAsync(provider);

        // Act
        Func<Task> act = () => UpdateVenueDetailsAsync(
            provider.Id, maxChildren: maxChildren, minAge: minAge, maxAge: maxAge);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, CheckViolation);
        error.ConstraintName.Should().Be("ck_providers_venue_details_complete");
    }

    [Fact]
    public async Task VenueDetails_ShouldBeRejected_WhenMinAgeIsGreaterThanMaxAge()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        await SaveAsync(provider);

        // Act
        Func<Task> act = () => UpdateVenueDetailsAsync(provider.Id, minAge: 7, maxAge: 6);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, CheckViolation);
        error.ConstraintName.Should().Be("ck_providers_venue_age_range");
    }

    [Theory]
    [InlineData(ProviderCategory.Catering)]
    [InlineData(ProviderCategory.Cakes)]
    public async Task VenueDetails_ShouldBeRejected_WhenProviderIsNotAVenue(ProviderCategory category)
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug(), category: category);
        await SaveAsync(provider);

        // Act
        Func<Task> act = () => UpdateVenueDetailsAsync(provider.Id);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, CheckViolation);
        error.ConstraintName.Should().Be("ck_providers_venue_details_category");
    }

    [Fact]
    public async Task VenueAnswers_ShouldBeStored_WhenTheyAreSet()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        VenueAnswers answers = VenueAnswers.Create(
            BringOwnRule.WithFee, 500, BringOwnRule.WithFee, null, PartyPrivacy.Private, "Javite pri rezervaciji",
            cardPayment: true, "Doplata 700 din po detetu", BringOwnRule.NotAllowed).Value;
        provider.ChangeVenueAnswers(answers, [new QuestionAndAnswer("Ima li lifta?", "Da.")], DateTime.UtcNow);

        // Act
        await SaveAsync(provider);

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.VenueAnswers.Should().Be(answers);
        saved.Questions.Select(q => (q.Position, q.Question, q.Answer)).Should().Equal((0, "Ima li lifta?", "Da."));
    }

    [Fact]
    public async Task VenueAnswers_ShouldBeNull_WhenNoneAreSet()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());

        // Act
        await SaveAsync(provider);

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.VenueAnswers.Should().BeNull();
        saved.Questions.Should().BeEmpty();
    }

    [Theory]
    [InlineData(1)]
    [InlineData(3)]
    [InlineData(0)]
    public async Task ChangeVenueAnswers_ShouldReplaceQuestions_WhenProviderIsLoadedFromDatabase(int count)
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.ChangeVenueAnswers(
            VenueAnswers.Create(BringOwnRule.Free, null, null, null, null, null, true, null, null).Value,
            [new QuestionAndAnswer("Prvo?", "Da."), new QuestionAndAnswer("Drugo?", "Ne.")],
            DateTime.UtcNow);
        await SaveAsync(provider);
        List<QuestionAndAnswer> questions = Enumerable.Range(0, count)
            .Select(i => new QuestionAndAnswer($"Pitanje {i}?", $"Odgovor {i}."))
            .ToList();
        VenueAnswers empty = VenueAnswers.Create(null, null, null, null, null, null, null, null, null).Value;

        // Act: load tracked in a new scope and replace everything, as the command does
        using (IServiceScope scope = _factory.Services.CreateScope())
        {
            IProviderRepository repository = scope.ServiceProvider.GetRequiredService<IProviderRepository>();
            Provider loaded = (await repository.GetByIdAsync(provider.Id, CancellationToken.None))!;
            loaded.ChangeVenueAnswers(empty, questions, DateTime.UtcNow).IsSuccess.Should().BeTrue();
            await scope.ServiceProvider.GetRequiredService<IUnitOfWork>().SaveChangesAsync();
        }

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.VenueAnswers.Should().BeNull();
        saved.Questions.OrderBy(q => q.Position).Select(q => (q.Question, q.Answer))
            .Should().Equal(questions.Select(q => (q.Question, q.Answer)));
    }

    [Theory]
    [InlineData("WithFee", null)]
    [InlineData("Free", 500)]
    [InlineData(null, 500)]
    public async Task VenueAnswers_ShouldBeRejected_WhenCakeFeeDoesNotMatchTheAnswer(string? ownCake, int? ownCakeFee)
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        await SaveAsync(provider);

        // Act
        Func<Task> act = () => UpdateVenueAnswersAsync(provider.Id, ownCake, ownCakeFee);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, CheckViolation);
        error.ConstraintName.Should().Be("ck_providers_venue_cake_fee");
    }

    [Fact]
    public async Task VenueAnswers_ShouldBeRejected_WhenFoodFeeIsSetWithoutWithFee()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        await SaveAsync(provider);

        // Act
        Func<Task> act = () => UpdateVenueAnswersAsync(provider.Id, null, null, "Free", 300);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, CheckViolation);
        error.ConstraintName.Should().Be("ck_providers_venue_food_fee");
    }

    [Fact]
    public async Task VenueAnswers_ShouldBeRejected_WhenProviderIsNotAVenue()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug(), category: ProviderCategory.Catering);
        await SaveAsync(provider);

        // Act
        Func<Task> act = () => UpdateVenueAnswersAsync(provider.Id, "Free", null);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, CheckViolation);
        error.ConstraintName.Should().Be("ck_providers_venue_answers_category");
    }

    [Theory]
    [InlineData("Novo ime", null, false, false, false, null)] // a pending name without a submit time
    [InlineData(null, "Novi opis", false, true, false, null)] // a description without its set flag
    [InlineData("Novo ime", null, false, true, false, "Ime nije dozvoljeno")] // a comment without a return time
    [InlineData("Novo ime", null, false, true, true, null)] // a return time without a comment
    [InlineData(null, null, false, false, true, "Ime nije dozvoljeno")] // a return with nothing submitted
    public async Task PendingChanges_ShouldBeRejected_WhenColumnsDisagree(
        string? pendingName, string? pendingDescription, bool descriptionSet, bool submitted, bool returned, string? comment)
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        await SaveAsync(provider);

        // Act
        Func<Task> act = () => UpdatePendingChangesAsync(
            provider.Id, pendingName, pendingDescription, descriptionSet, submitted, returned, comment);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, CheckViolation);
        error.ConstraintName.Should().Be("ck_providers_pending_changes");
    }

    [Fact]
    public async Task PendingChanges_ShouldBeStored_WhenOnlyAPhotoIsWaiting()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        await SaveAsync(provider);

        // Act: a submit time without a pending text, because the waiting photo is another row
        Func<Task> act = () => UpdatePendingChangesAsync(
            provider.Id, pendingName: null, pendingDescription: null, descriptionSet: false, submitted: true, returned: false, comment: null);

        // Assert
        await act.Should().NotThrowAsync();
    }

    [Fact]
    public async Task ProfileFactsAndHighlights_ShouldBeStored_WhenTheyAreSet()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.ChangeProfileFacts("Liman 2", "Autobus 4", "Parking ispred", "https://kuula.co/share/abc", DateTime.UtcNow);
        provider.ChangeHighlights(
            [new HighlightText("trees", "Dvorište", "ograđeno"), new HighlightText("snowflake", "Klima", null)], DateTime.UtcNow);

        // Act
        await SaveAsync(provider);

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.AreaLabel.Should().Be("Liman 2");
        saved.TransitNote.Should().Be("Autobus 4");
        saved.ParkingNote.Should().Be("Parking ispred");
        saved.TourUrl.Should().Be("https://kuula.co/share/abc");
        saved.Highlights.OrderBy(h => h.Position).Select(h => (h.Icon, h.Title, h.Note))
            .Should().Equal(("trees", "Dvorište", "ograđeno"), ("snowflake", "Klima", (string?)null));
    }

    [Fact]
    public async Task ChangeHighlights_ShouldReplaceRows_WhenProviderIsLoadedFromDatabase()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.ChangeHighlights(
            [new HighlightText("trees", "Dvorište", null), new HighlightText("snowflake", "Klima", null)], DateTime.UtcNow);
        await SaveAsync(provider);

        // Act: load tracked in a new scope and replace the list, as the command does
        using (IServiceScope scope = _factory.Services.CreateScope())
        {
            IProviderRepository repository = scope.ServiceProvider.GetRequiredService<IProviderRepository>();
            Provider loaded = (await repository.GetByIdAsync(provider.Id, CancellationToken.None))!;
            loaded.ChangeHighlights([new HighlightText("ban", "Nepušački", "pušenje u dvorištu")], DateTime.UtcNow)
                .IsSuccess.Should().BeTrue();
            await scope.ServiceProvider.GetRequiredService<IUnitOfWork>().SaveChangesAsync();
        }

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.Highlights.Select(h => (h.Position, h.Icon, h.Title)).Should().Equal((0, "ban", "Nepušački"));
    }

    [Fact]
    public async Task Extras_ShouldBeStored_WhenTheyAreSet()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.ChangeExtras(
            [new ExtraText(null, "Torta", "2 kg", 5000m), new ExtraText(null, "Baloni", null, 2500m)], DateTime.UtcNow);

        // Act
        await SaveAsync(provider);

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.Extras.OrderBy(e => e.Position).Select(e => (e.Id, e.Name, e.Note, e.Price)).Should().Equal(
            provider.Extras.Select(e => (e.Id, e.Name, e.Note, e.Price)));
    }

    [Fact]
    public async Task ChangeExtras_ShouldKeepReorderAndRemoveRows_WhenProviderIsLoadedFromDatabase()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.ChangeExtras(
            [new ExtraText(null, "Torta", null, 5000m), new ExtraText(null, "Baloni", null, 2500m), new ExtraText(null, "Fotograf", null, 4000m)],
            DateTime.UtcNow);
        await SaveAsync(provider);
        Guid[] ids = [.. provider.Extras.Select(e => e.Id)];

        // Act: load tracked in a new scope and swap two names in one save, as the command does
        using (IServiceScope scope = _factory.Services.CreateScope())
        {
            IProviderRepository repository = scope.ServiceProvider.GetRequiredService<IProviderRepository>();
            Provider loaded = (await repository.GetByIdAsync(provider.Id, CancellationToken.None))!;
            loaded.ChangeExtras(
                [new ExtraText(ids[2], "Torta", null, 4000m), new ExtraText(ids[0], "Fotograf", "1 sat", 5000m)], DateTime.UtcNow)
                .IsSuccess.Should().BeTrue();
            await scope.ServiceProvider.GetRequiredService<IUnitOfWork>().SaveChangesAsync();
        }

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.Extras.OrderBy(e => e.Position).Select(e => (e.Id, e.Position, e.Name, e.Note))
            .Should().Equal((ids[2], 0, "Torta", (string?)null), (ids[0], 1, "Fotograf", "1 sat"));
    }

    [Fact]
    public async Task Amenities_ShouldLoadWithProvider_WhenTheyAreSet()
    {
        // Arrange
        IReadOnlyList<Amenity> amenities = await GetSeededAmenitiesAsync(2);
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.ChangeAmenities(amenities, DateTime.UtcNow);

        // Act
        await SaveAsync(provider);

        // Assert: GetByIdAsync in a new scope, without asking for the amenities
        using IServiceScope scope = _factory.Services.CreateScope();
        Provider saved = (await scope.ServiceProvider.GetRequiredService<IProviderRepository>()
            .GetByIdAsync(provider.Id, CancellationToken.None))!;
        saved.Amenities.Select(a => a.AmenityId).Should().BeEquivalentTo(amenities.Select(a => a.Id));
    }

    [Fact]
    public async Task ChangeAmenities_ShouldSaveOnlyChangedRows_WhenProviderIsLoadedFromDatabase()
    {
        // Arrange
        IReadOnlyList<Amenity> amenities = await GetSeededAmenitiesAsync(3);
        Amenity kept = amenities[0];
        Amenity removed = amenities[1];
        Amenity added = amenities[2];
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.ChangeAmenities([kept, removed], DateTime.UtcNow);
        await SaveAsync(provider);

        // Act: load tracked in a new scope and replace the set, as the 1.9 command will
        using (IServiceScope scope = _factory.Services.CreateScope())
        {
            Provider loaded = (await scope.ServiceProvider.GetRequiredService<IProviderRepository>()
                .GetByIdAsync(provider.Id, CancellationToken.None))!;
            loaded.ChangeAmenities([kept, added], DateTime.UtcNow);

            KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
            IEnumerable<EntityState> states = context.ChangeTracker.Entries<ProviderAmenity>()
                .Where(e => e.State != EntityState.Unchanged)
                .Select(e => e.State);
            states.Should().BeEquivalentTo([EntityState.Added, EntityState.Deleted]);

            await scope.ServiceProvider.GetRequiredService<IUnitOfWork>().SaveChangesAsync();
        }

        // Assert
        List<Guid> saved = await GetAmenityIdsAsync(provider.Id);
        saved.Should().BeEquivalentTo([kept.Id, added.Id]);
    }

    [Fact]
    public async Task Amenities_ShouldBeRejected_WhenAmenityDoesNotExist()
    {
        // Arrange
        Amenity unknown = Amenity.Create("nepostojeca", LocalizedText.Create("Nepostojeća").Value, 99, isSearchFilter: false).Value;
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.ChangeAmenities([unknown], DateTime.UtcNow);

        // Act
        Func<Task> act = () => SaveAsync(provider);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, ForeignKeyViolation);
        error.ConstraintName.Should().Be("fk_provider_amenities_amenities_amenity_id");
    }

    [Fact]
    public async Task Amenities_ShouldBeRejected_WhenRowIsDuplicated()
    {
        // Arrange
        Amenity amenity = (await GetSeededAmenitiesAsync(1))[0];
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.ChangeAmenities([amenity], DateTime.UtcNow);
        await SaveAsync(provider);

        // Act: past the domain, which never adds the same amenity twice
        Func<Task> act = async () =>
        {
            using IServiceScope scope = _factory.Services.CreateScope();
            await scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>().Database.ExecuteSqlAsync(
                $"INSERT INTO provider_amenities (provider_id, amenity_id) VALUES ({provider.Id}, {amenity.Id})");
        };

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, UniqueViolation);
        error.ConstraintName.Should().Be("pk_provider_amenities");
    }

    [Fact]
    public async Task DeleteAmenity_ShouldFail_WhenAProviderUsesIt()
    {
        // Arrange
        Amenity amenity = (await GetSeededAmenitiesAsync(1))[0];
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.ChangeAmenities([amenity], DateTime.UtcNow);
        await SaveAsync(provider);

        // Act
        Func<Task> act = () => DeleteInRolledBackTransactionAsync("DELETE FROM amenities WHERE id = {0}", amenity.Id);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, RestrictViolation);
        error.ConstraintName.Should().Be("fk_provider_amenities_amenities_amenity_id");
    }

    [Fact]
    public async Task DeleteProvider_ShouldDeleteItsAmenities()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.ChangeAmenities(await GetSeededAmenitiesAsync(2), DateTime.UtcNow);
        await SaveAsync(provider);

        // Act
        using (IServiceScope scope = _factory.Services.CreateScope())
        {
            await scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>().Database.ExecuteSqlAsync(
                $"DELETE FROM providers WHERE id = {provider.Id}");
        }

        // Assert
        List<Guid> left = await GetAmenityIdsAsync(provider.Id);
        left.Should().BeEmpty();
    }

    [Fact]
    public async Task Members_ShouldLoadWithProvider_WhenTheyAreAdded()
    {
        // Arrange
        Guid userId = (await HttpClient.RegisterAndLoginAsync(Faker)).UserId;
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.AddMember(userId, ProviderMemberRole.Owner, UtcNowInMicroseconds());

        // Act
        await SaveAsync(provider);

        // Assert
        using IServiceScope scope = _factory.Services.CreateScope();
        Provider saved = (await scope.ServiceProvider.GetRequiredService<IProviderRepository>()
            .GetByIdAsync(provider.Id, CancellationToken.None))!;
        saved.Members.Should().BeEquivalentTo(provider.Members);
    }

    [Fact]
    public async Task Members_ShouldBeRejected_WhenUserDoesNotExist()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.AddMember(Guid.CreateVersion7(), ProviderMemberRole.Owner, DateTime.UtcNow);

        // Act
        Func<Task> act = () => SaveAsync(provider);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, ForeignKeyViolation);
        error.ConstraintName.Should().Be("fk_provider_members_users_user_id");
    }

    [Fact]
    public async Task Members_ShouldBeRejected_WhenRowIsDuplicated()
    {
        // Arrange
        Guid userId = (await HttpClient.RegisterAndLoginAsync(Faker)).UserId;
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.AddMember(userId, ProviderMemberRole.Owner, DateTime.UtcNow);
        await SaveAsync(provider);

        // Act: past the domain, which never adds the same user twice
        Func<Task> act = async () =>
        {
            using IServiceScope scope = _factory.Services.CreateScope();
            await scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>().Database.ExecuteSqlAsync(
                $"INSERT INTO provider_members (provider_id, user_id, role, joined_at_utc) VALUES ({provider.Id}, {userId}, 'Owner', now())");
        };

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, UniqueViolation);
        error.ConstraintName.Should().Be("pk_provider_members");
    }

    [Fact]
    public async Task DeleteUser_ShouldFail_WhenUserIsAMember()
    {
        // Arrange
        Guid userId = (await HttpClient.RegisterAndLoginAsync(Faker)).UserId;
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.AddMember(userId, ProviderMemberRole.Owner, DateTime.UtcNow);
        await SaveAsync(provider);

        // Act
        Func<Task> act = () => DeleteInRolledBackTransactionAsync("DELETE FROM identity.users WHERE id = {0}", userId);

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, RestrictViolation);
        error.ConstraintName.Should().Be("fk_provider_members_users_user_id");
    }

    [Fact]
    public async Task DeleteProvider_ShouldDeleteItsMembers()
    {
        // Arrange
        Guid userId = (await HttpClient.RegisterAndLoginAsync(Faker)).UserId;
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        provider.AddMember(userId, ProviderMemberRole.Owner, DateTime.UtcNow);
        await SaveAsync(provider);

        // Act
        using (IServiceScope scope = _factory.Services.CreateScope())
        {
            await scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>().Database.ExecuteSqlAsync(
                $"DELETE FROM providers WHERE id = {provider.Id}");
        }

        // Assert
        bool left = await DbContext.Set<ProviderMember>().AsNoTracking().AnyAsync(m => m.ProviderId == provider.Id);
        left.Should().BeFalse();
    }

    [Fact]
    public async Task SaveChanges_ShouldThrowConcurrencyConflict_WhenRowChangedAfterLoad()
    {
        // Arrange: one scope loads the provider, another changes the row before the first one saves
        Provider created = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        await SaveAsync(created);

        using IServiceScope editor = _factory.Services.CreateScope();
        IProviderRepository repository = editor.ServiceProvider.GetRequiredService<IProviderRepository>();
        Provider provider = (await repository.GetByIdAsync(created.Id, CancellationToken.None))!;
        uint loadedVersion = repository.GetVersion(provider);

        using (IServiceScope other = _factory.Services.CreateScope())
        {
            await other.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>().Database.ExecuteSqlAsync(
                $"UPDATE providers SET name = 'Changed elsewhere' WHERE id = {created.Id}");
        }

        provider.ChangeBookingPolicy(BookingPolicy.Create(DepositType.None, null, null, 7).Value, DateTime.UtcNow);

        // Act
        Func<Task> act = () => editor.ServiceProvider.GetRequiredService<IUnitOfWork>().SaveChangesAsync(CancellationToken.None);

        // Assert
        await act.Should().ThrowAsync<ConcurrencyConflictException>();
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == created.Id);
        saved.Name.Should().Be("Changed elsewhere");
        saved.BookingPolicy.Should().BeNull();
        loadedVersion.Should().NotBe(0u);
    }

    // timestamptz keeps microseconds, so a time with finer ticks wouldn't come back equal
    private static DateTime UtcNowInMicroseconds()
    {
        DateTime utcNow = DateTime.UtcNow;

        return new DateTime(utcNow.Ticks - utcNow.Ticks % TimeSpan.TicksPerMicrosecond, DateTimeKind.Utc);
    }

    private static string UniqueSlug() => $"provider-{Guid.CreateVersion7():N}";

    private async Task<District> GetNoviSadDistrictAsync()
    {
        City noviSad = await DbContext.Cities.AsNoTracking().SingleAsync(c => c.Slug == DevelopmentSeeder.NoviSadSlug);

        return await DbContext.Districts.AsNoTracking().FirstAsync(d => d.CityId == noviSad.Id);
    }

    private async Task<IReadOnlyList<Amenity>> GetSeededAmenitiesAsync(int count) =>
        await DbContext.Amenities.AsNoTracking().OrderBy(a => a.SortOrder).Take(count).ToListAsync();

    private Task<List<Guid>> GetAmenityIdsAsync(Guid providerId) =>
        DbContext.Set<ProviderAmenity>().AsNoTracking()
            .Where(a => a.ProviderId == providerId)
            .Select(a => a.AmenityId)
            .ToListAsync();

    [Fact]
    public async Task ReviewFields_ShouldBeStored_WhenProfileIsReviewedAndBlocked()
    {
        // Arrange: the phone is required for review, so it is set through the basic info
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        DateTime utcNow = DateTime.UtcNow;
        provider.ChangeBasicInfo(
            provider.Name, null, provider.Address, provider.CityId, null, cityHasDistricts: false, provider.Location,
            PhoneNumber.Create("063 123 4567").Value, requiresReview: false, utcNow).IsSuccess.Should().BeTrue();
        provider.ChangeBookingPolicy(BookingPolicy.Create(DepositType.None, null, null, 7).Value, utcNow);
        provider.ChangeVenueDetails(
            VenueDetails.Create(30, null, 3, 10).Value, utcNow);
        for (int i = 0; i < ProviderMedia.MinCountForReview; i++)
        {
            provider.AddMedia(Guid.CreateVersion7(), 1600, 1200, requiresReview: false, utcNow).IsSuccess.Should().BeTrue();
        }

        provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, utcNow).IsSuccess.Should().BeTrue();
        provider.RequestChanges("Dodajte opis", utcNow).IsSuccess.Should().BeTrue();
        provider.Block("Provera", utcNow).IsSuccess.Should().BeTrue();

        // Act
        await SaveAsync(provider);

        // Assert
        Provider saved = await DbContext.Providers.AsNoTracking().SingleAsync(p => p.Id == provider.Id);
        saved.Status.Should().Be(ProviderStatus.ChangesRequested);
        saved.ReviewNotes.Should().Be("Dodajte opis");
        saved.SubmittedAtUtc.Should().BeCloseTo(utcNow, TimeSpan.FromMilliseconds(1));
        saved.ReviewedAtUtc.Should().BeCloseTo(utcNow, TimeSpan.FromMilliseconds(1));
        saved.HiddenAtUtc.Should().BeCloseTo(utcNow, TimeSpan.FromMilliseconds(1));
        saved.HiddenReason.Should().Be("Provera");
        saved.IsBlocked.Should().BeTrue();
    }

    [Theory]
    [InlineData(true, false)]
    [InlineData(false, true)]
    public async Task Hidden_ShouldBeRejected_WhenTimeAndReasonDoNotMatch(bool setTime, bool setReason)
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        await SaveAsync(provider);
        DateTime? hiddenAtUtc = setTime ? DateTime.UtcNow : null;
        string? reason = setReason ? "Provera" : null;

        // Act: written past the domain rules, so only the check constraint can stop it
        Func<Task> act = async () =>
        {
            using IServiceScope scope = _factory.Services.CreateScope();
            KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
            await context.Database.ExecuteSqlAsync(
                $"UPDATE providers SET hidden_at_utc = {hiddenAtUtc}, hidden_reason = {reason} WHERE id = {provider.Id}");
        };

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, CheckViolation);
        error.ConstraintName.Should().Be("ck_providers_hidden");
    }

    [Fact]
    public async Task Blocked_ShouldBeRejected_WhenProfileIsNotHidden()
    {
        // Arrange
        Provider provider = await CreateInCityWithoutDistrictsAsync(UniqueSlug());
        await SaveAsync(provider);

        // Act: written past the domain rules, so only the check constraint can stop it
        Func<Task> act = async () =>
        {
            using IServiceScope scope = _factory.Services.CreateScope();
            KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
            await context.Database.ExecuteSqlAsync($"UPDATE providers SET is_blocked = true WHERE id = {provider.Id}");
        };

        // Assert
        PostgresException error = await ShouldFailInDatabase(act, CheckViolation);
        error.ConstraintName.Should().Be("ck_providers_blocked");
    }

    private async Task<Provider> CreateInCityWithoutDistrictsAsync(
        string slug, GeoCoordinate? location = null, ProviderCategory category = ProviderCategory.Venue)
    {
        City city = await DbContext.Cities.AsNoTracking().SingleAsync(c => c.Slug == CityWithoutDistrictsSlug);

        return Provider.Create(
            slug, Faker.Company.CompanyName(), category, null, Faker.Address.StreetAddress(),
            city.Id, null, cityHasDistricts: false, location ?? GeoCoordinate.Create(44.8125, 20.4612).Value,
            null, isClaimed: false, DateTime.UtcNow).Value;
    }

    // Each save gets its own scope, so a failed save leaves nothing tracked for the next one
    private async Task SaveAsync(params Provider[] providers)
    {
        using IServiceScope scope = _factory.Services.CreateScope();
        IProviderRepository repository = scope.ServiceProvider.GetRequiredService<IProviderRepository>();
        foreach (Provider provider in providers)
        {
            repository.Insert(provider);
        }

        await scope.ServiceProvider.GetRequiredService<IUnitOfWork>().SaveChangesAsync();
    }

    // Writes the columns directly, past the domain rules, so only the check constraints can stop it
    private async Task UpdateBookingPolicyAsync(
        Guid id, string? depositType, int? depositValue, int? depositDueDays, int? finalChildCountDays)
    {
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        await context.Database.ExecuteSqlAsync(
            $"""
            UPDATE providers
            SET booking_deposit_type = {depositType},
                booking_deposit_value = {depositValue},
                booking_deposit_due_days = {depositDueDays},
                booking_final_child_count_days = {finalChildCountDays}
            WHERE id = {id}
            """);
    }

    // A complete, valid set by default, written past the domain rules; each test breaks one part of it
    private async Task UpdateVenueDetailsAsync(
        Guid id,
        int? maxChildren = 30,
        int? minAge = 3,
        int? maxAge = 10)
    {
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        await context.Database.ExecuteSqlAsync(
            $"""
            UPDATE providers
            SET venue_max_children = {maxChildren},
                venue_max_adults = {(int?)null},
                venue_min_age = {minAge},
                venue_max_age = {maxAge}
            WHERE id = {id}
            """);
    }

    // Written past the domain rules, so only the check constraints can stop it
    private async Task UpdatePendingChangesAsync(
        Guid id, string? pendingName, string? pendingDescription, bool descriptionSet, bool submitted, bool returned,
        string? comment)
    {
        DateTime? submittedAtUtc = submitted ? DateTime.UtcNow : null;
        DateTime? returnedAtUtc = returned ? DateTime.UtcNow : null;
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        await context.Database.ExecuteSqlAsync(
            $"""
            UPDATE providers
            SET pending_name = {pendingName},
                pending_description = {pendingDescription},
                pending_description_set = {descriptionSet},
                changes_submitted_at_utc = {submittedAtUtc},
                changes_returned_at_utc = {returnedAtUtc},
                changes_return_comment = {comment}
            WHERE id = {id}
            """);
    }

    private async Task UpdateVenueAnswersAsync(
        Guid id, string? ownCake, int? ownCakeFee, string? ownFoodAndDrinks = null, int? ownFoodAndDrinksFee = null)
    {
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        await context.Database.ExecuteSqlAsync(
            $"""
            UPDATE providers
            SET venue_own_cake = {ownCake},
                venue_own_cake_fee = {ownCakeFee},
                venue_own_food_and_drinks = {ownFoodAndDrinks},
                venue_own_food_and_drinks_fee = {ownFoodAndDrinksFee}
            WHERE id = {id}
            """);
    }

    // Rolled back, so a missing foreign key can't delete seed data that other tests need
    private async Task DeleteInRolledBackTransactionAsync(string sql, Guid id)
    {
        using IServiceScope scope = _factory.Services.CreateScope();
        KidsPartyVenueDbContext context = scope.ServiceProvider.GetRequiredService<KidsPartyVenueDbContext>();
        await using IDbContextTransaction transaction = await context.Database.BeginTransactionAsync();
        await context.Database.ExecuteSqlRawAsync(sql, id);
        await transaction.RollbackAsync();
    }

    private static async Task<PostgresException> ShouldFailInDatabase(Func<Task> act, string sqlState)
    {
        Exception exception = (await act.Should().ThrowAsync<Exception>()).Which;
        PostgresException error = (exception as PostgresException ?? exception.InnerException as PostgresException)!;
        error.Should().NotBeNull();
        error.SqlState.Should().Be(sqlState);

        return error;
    }
}
