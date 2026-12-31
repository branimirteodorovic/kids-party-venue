using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using AwesomeAssertions;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Lookups;
using KidsPartyVenue.Application.Paging;
using KidsPartyVenue.Application.Providers.SearchProviders;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Amenities;
using KidsPartyVenue.Domain.Cities;
using KidsPartyVenue.Domain.Geography;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Offerings;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;
using KidsPartyVenue.IntegrationTests.Abstractions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Providers;

/// <summary>
/// Each test searches its own venues in Subotica, which is opened with two districts and emptied again afterwards,
/// because other tests publish in Novi Sad and count the open cities and districts.
/// </summary>
public sealed class SearchProvidersTests(IntegrationTestWebAppFactory factory) : BaseIntegrationTest(factory), IAsyncLifetime
{
    private const string CitySlug = "subotica";
    private const double Latitude = 46.1;
    private const double Longitude = 19.665;
    private const double DegreesPerKilometer = 1 / 111.17;

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly ICacheService _cache = factory.Services.GetRequiredService<ICacheService>();

    private Guid _cityId;
    private District _center = null!;
    private District _far = null!;
    private int _created;

    public async Task InitializeAsync()
    {
        _cityId = await DbContext.Cities.Where(c => c.Slug == CitySlug).Select(c => c.Id).SingleAsync();
        await OpenCategoryAsync();
        _center = District.Create(_cityId, "centar", LocalizedText.Create("Centar", "City Centre", "Центр").Value, At(0)).Value;
        _far = District.Create(_cityId, "palic", LocalizedText.Create("Palić", ru: "Палич").Value, At(10)).Value;
        DbContext.Districts.AddRange(_center, _far);
        await DbContext.SaveChangesAsync();

        // The tests search with the same parameters, so a page of the previous test would answer
        await ClearCacheAsync();
    }

    public async Task DisposeAsync()
    {
        await DbContext.Database.ExecuteSqlAsync($"DELETE FROM providers WHERE city_id = {_cityId}");
        await DbContext.Database.ExecuteSqlAsync($"DELETE FROM districts WHERE city_id = {_cityId}");
        await CloseCategoryAsync();
    }

    [Fact]
    public async Task Search_ShouldFindOnlyPubliclyVisibleVenuesOfTheCity()
    {
        // Arrange
        await AddVenueAsync("Vidljiva");
        await SetAsync(await AddVenueAsync("Nacrt"), "status = 'Draft'");
        await SetAsync(await AddVenueAsync("Na proveri"), "status = 'PendingReview'");
        await SetAsync(await AddVenueAsync("Skrivena"), "hidden_at_utc = now(), hidden_reason = 'Test'");
        await SetAsync(await AddVenueAsync("Torte"), "category = 'Cakes', venue_max_children = NULL, venue_max_adults = NULL, venue_min_age = NULL, venue_max_age = NULL");

        Guid elsewhere = await AddVenueAsync("Novi Sad");
        await DbContext.Database.ExecuteSqlAsync(
            $"UPDATE providers SET district_id = NULL, city_id = (SELECT id FROM cities WHERE slug = 'novi-sad') WHERE id = {elsewhere}");

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchAsync();
        await DbContext.Database.ExecuteSqlAsync($"DELETE FROM providers WHERE id = {elsewhere}");

        // Assert
        Names(page).Should().Equal("Vidljiva");
        page.TotalCount.Should().Be(1);
    }

    [Theory]
    [InlineData("nepostojeci", "Venue")]
    [InlineData("beograd", "Venue")]
    [InlineData(CitySlug, "Cakes")]
    public async Task Search_ShouldReturnTheSameNotFound_WhenTheCityIsUnknownOrTheCategoryIsNotOpen(string city, string category)
    {
        // Act
        HttpResponseMessage response = await HttpClient.GetAsync($"providers/search?city={city}&category={category}");

        // Assert
        await ShouldFailWith(response, HttpStatusCode.NotFound, "Search.CategoryNotOpen");
    }

    [Fact]
    public async Task Search_ShouldCheckTheVenueAndItsOfferings_WhenChildrenAreGiven()
    {
        // Arrange
        await AddVenueAsync("Staje tacno", maxChildren: 20, offerings: [PerChild(1000, max: 20)]);
        await AddVenueAsync("Bez granice paketa", maxChildren: 40, offerings: [PerChild(1000)]);
        await AddVenueAsync("Mala", maxChildren: 19, offerings: [PerChild(1000)]);
        await AddVenueAsync("Mali paketi", maxChildren: 40, offerings: [PerChild(1000, max: 19)]);
        await AddVenueAsync("Bez paketa", maxChildren: 40, offerings: []);

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchAsync("children=20");

        // Assert
        Names(page).Should().BeEquivalentTo("Staje tacno", "Bez granice paketa", "Bez paketa");
        ProviderSearchResponse withoutOfferings = page.Items.Single(i => i.Name == "Bez paketa");
        withoutOfferings.PriceFrom.Should().BeNull();
        withoutOfferings.Estimate.Should().BeNull();
    }

    [Fact]
    public async Task Search_ShouldKeepVenuesWithoutALimit_WhenAdultsAreGiven()
    {
        // Arrange
        await AddVenueAsync("Bez granice", maxAdults: null);
        await AddVenueAsync("Tacno", maxAdults: 25);
        await AddVenueAsync("Premalo", maxAdults: 24);

        // Act & Assert
        Names(await SearchAsync("adults=25")).Should().BeEquivalentTo("Bez granice", "Tacno");
    }

    [Theory]
    [InlineData("ages=UpTo3", "Do 3", "Od 3 do 4")]
    [InlineData("ages=From4To6", "Od 3 do 4", "Samo 6")]
    [InlineData("ages=From7To10", "Samo 7", "Samo 10")]
    [InlineData("ages=From11", "Od 11")]
    [InlineData("ages=UpTo3&ages=From11", "Do 3", "Od 3 do 4", "Od 11")]
    public async Task Search_ShouldFindVenuesWhoseAgesOverlap_WhenAgeGroupsAreGiven(string query, params string[] expected)
    {
        // Arrange
        await AddVenueAsync("Do 3", ages: (0, 3));
        await AddVenueAsync("Od 3 do 4", ages: (3, 4));
        await AddVenueAsync("Samo 6", ages: (6, 6));
        await AddVenueAsync("Samo 7", ages: (7, 7));
        await AddVenueAsync("Samo 10", ages: (10, 10));
        await AddVenueAsync("Od 11", ages: (11, 18));

        // Act & Assert
        Names(await SearchAsync(query)).Should().BeEquivalentTo(expected);
    }

    [Fact]
    public async Task Search_ShouldNeedEveryAmenity_WhenAmenitiesAreGiven()
    {
        // Arrange: trampolina isn't offered as a filter, but can be searched by
        await AddVenueAsync("Oba", amenities: ["parking", "trampolina", "dvoriste"]);
        await AddVenueAsync("Samo parking", amenities: ["parking"]);
        await AddVenueAsync("Nijedan");

        // Act & Assert
        Names(await SearchAsync("amenities=parking&amenities=trampolina&amenities=parking")).Should().Equal("Oba");
        Names(await SearchAsync("amenities=parking")).Should().BeEquivalentTo("Oba", "Samo parking");
    }

    [Theory]
    [InlineData("ownCake=true")]
    [InlineData("ownFood=true")]
    public async Task Search_ShouldLeaveOutVenuesThatForbidItOrHaveNotAnswered_WhenOwnCakeOrFoodIsWanted(string query)
    {
        // Arrange
        await AddVenueAsync("Besplatno", own: BringOwnRule.Free);
        await AddVenueAsync("Uz doplatu", own: BringOwnRule.WithFee);
        await AddVenueAsync("Ne moze", own: BringOwnRule.NotAllowed);
        await AddVenueAsync("Bez odgovora");

        // Act & Assert
        Names(await SearchAsync(query)).Should().BeEquivalentTo("Besplatno", "Uz doplatu");
        Names(await SearchAsync(query.Replace("true", "false", StringComparison.Ordinal))).Should().HaveCount(4);
    }

    [Fact]
    public async Task Search_ShouldNeedEveryFilter_WhenSeveralAreGiven()
    {
        // Arrange: each of the others fails exactly one filter
        string[] parking = ["parking"];
        OfferingTerms[] cheap = [PerChild(1000)];
        await AddVenueAsync("Sve", _center, null, 20, 10, (4, 6), BringOwnRule.Free, parking, cheap);
        await AddVenueAsync("Deca", _center, null, 19, 10, (4, 6), BringOwnRule.Free, parking, cheap);
        await AddVenueAsync("Odrasli", _center, null, 20, 9, (4, 6), BringOwnRule.Free, parking, cheap);
        await AddVenueAsync("Uzrast", _center, null, 20, 10, (7, 10), BringOwnRule.Free, parking, cheap);
        await AddVenueAsync("Torta", _center, null, 20, 10, (4, 6), BringOwnRule.NotAllowed, parking, cheap);
        await AddVenueAsync("Parking", _center, null, 20, 10, (4, 6), BringOwnRule.Free, null, cheap);
        await AddVenueAsync("Cena", _center, null, 20, 10, (4, 6), BringOwnRule.Free, parking, [PerChild(1001)]);
        await AddVenueAsync("Kvart", _far, At(10), 20, 10, (4, 6), BringOwnRule.Free, parking, cheap);

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchAsync(
            "children=20&adults=10&ages=From4To6&ownCake=true&amenities=parking&budget=20000&districts=centar");

        // Assert
        Names(page).Should().Equal("Sve");
    }

    [Theory]
    [InlineData(9, 10_000)] // the minimum of 10 is paid
    [InlineData(10, 10_000)]
    [InlineData(29, 29_000)]
    [InlineData(30, 27_000)] // 10% off from 30
    public async Task Search_ShouldEstimatePerChildPrices_WithTheMinimumAndTheDiscount(int children, decimal total)
    {
        // Arrange
        await AddVenueAsync("Po detetu", offerings: [PerChild(1000, min: 10, discount: new GroupDiscount(30, 10))]);

        // Act
        ProviderSearchResponse venue = (await SearchAsync($"children={children}")).Items.Single();

        // Assert
        venue.Estimate!.Total.Should().Be(total);
        venue.PriceFrom.Should().Be(new PriceFromResponse(PricingModel.PerChild, 1000m, 120));
    }

    [Fact]
    public async Task Search_ShouldRoundTheDiscountToTenDinars()
    {
        // Arrange: 7% of 20 × 1.090 is 1.526
        await AddVenueAsync("Popust", offerings: [PerChild(1090, discount: new GroupDiscount(20, 7))]);

        // Act & Assert
        (await SearchAsync("children=20")).Items.Single().Estimate!.Total.Should().Be(21_800m - 1_530m);
    }

    [Theory]
    [InlineData(15, 18_000)]
    [InlineData(16, 18_800)]
    [InlineData(20, 22_000)]
    public async Task Search_ShouldEstimateFlatPrices_WithEachChildOverTheIncludedNumber(int children, decimal total)
    {
        // Arrange: the weekend price isn't used before search knows the date (4.9)
        await AddVenueAsync("Paket", offerings: [Flat(18_000, new ExtraChildPrice(15, 800)) with { WeekendPrice = 25_000 }]);

        // Act
        ProviderSearchResponse venue = (await SearchAsync($"children={children}")).Items.Single();

        // Assert
        venue.Estimate!.Total.Should().Be(total);
        venue.PriceFrom.Should().Be(new PriceFromResponse(PricingModel.Flat, 18_000m, 120));
    }

    [Fact]
    public async Task Search_ShouldShowTheCheapestOffering_AndIgnoreArchivedOnes()
    {
        // Arrange
        Guid id = await AddVenueAsync("Tri paketa", offerings: [PerChild(1000), Flat(15_000), Flat(5_000)]);
        List<Offering> offerings = await DbContext.Offerings.AsNoTracking().Where(o => o.ProviderId == id).ToListAsync();
        await DbContext.Database.ExecuteSqlAsync($"UPDATE offerings SET archived_at_utc = now() WHERE provider_id = {id} AND price = 5000");

        // Act
        ProviderSearchResponse withChildren = (await SearchAsync("children=20")).Items.Single();
        ProviderSearchResponse fewChildren = (await SearchAsync("children=10")).Items.Single();
        ProviderSearchResponse withoutChildren = (await SearchAsync()).Items.Single();

        // Assert
        withChildren.Estimate.Should().Be(new PriceEstimateResponse(offerings.Single(o => o.Price == 15_000).Id, 15_000m));
        withChildren.PriceFrom!.PricingModel.Should().Be(PricingModel.Flat);
        fewChildren.Estimate.Should().Be(new PriceEstimateResponse(offerings.Single(o => o.Price == 1000).Id, 10_000m));
        withoutChildren.Estimate.Should().BeNull();
        withoutChildren.PriceFrom.Should().Be(new PriceFromResponse(PricingModel.PerChild, 1000m, 120));
    }

    [Theory]
    [InlineData("budget=20000", "Po detetu 1000", "Paket 18000")]
    [InlineData("budget=19999", "Paket 18000")]
    [InlineData("budget=17999")]
    [InlineData("pricePerChildFrom=1000", "Po detetu 1000")]
    [InlineData("pricePerChildTo=900", "Paket 18000")] // 18.000 / 20
    [InlineData("pricePerChildTo=899")]
    [InlineData("pricePerChildFrom=900&pricePerChildTo=1000", "Po detetu 1000", "Paket 18000")]
    public async Task Search_ShouldFilterByPrice_AndLeaveOutVenuesWithoutOne(string query, params string[] expected)
    {
        // Arrange
        await AddVenueAsync("Po detetu 1000", offerings: [PerChild(1000)]);
        await AddVenueAsync("Paket 18000", offerings: [Flat(18_000)]);
        await AddVenueAsync("Bez paketa", offerings: []);

        // Act & Assert
        Names(await SearchAsync($"children=20&{query}")).Should().BeEquivalentTo(expected);
    }

    [Fact]
    public async Task Search_ShouldNeedOneOfferingThatPassesEveryPriceFilter()
    {
        // Arrange: one offering passes the budget and the other the price per child, but neither both
        await AddVenueAsync("Svaki po jedan", offerings: [Flat(10_000), PerChild(1000)]);
        Guid both = await AddVenueAsync("Jedan oba", offerings: [Flat(10_000), PerChild(800)]);

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchAsync("children=20&budget=16000&pricePerChildFrom=800");

        // Assert: the card shows the offering that passed, not the cheapest one
        ProviderSearchResponse venue = page.Items.Should().ContainSingle().Subject;
        venue.Id.Should().Be(both);
        venue.Estimate!.Total.Should().Be(16_000m);
    }

    [Fact]
    public async Task Search_ShouldAddVenuesNearTheChosenDistricts_AndMarkThem()
    {
        // Arrange: distances from the center of the chosen district, which has no venue at the center itself
        await AddVenueAsync("U kvartu, daleko od centra", _center, At(4));
        await AddVenueAsync("Blizu", _far, At(2.4));
        await AddVenueAsync("Predaleko", _far, At(2.6));

        // Act
        PagedResponse<ProviderSearchResponse> chosen = await SearchAsync("districts=centar");
        PagedResponse<ProviderSearchResponse> both = await SearchAsync("districts=centar&districts=palic");
        PagedResponse<ProviderSearchResponse> everywhere = await SearchAsync();

        // Assert: the nearby venue is newer, but comes after the chosen district
        chosen.Items.Select(i => (i.Name, i.IsNearby)).Should().Equal(("U kvartu, daleko od centra", false), ("Blizu", true));
        both.Items.Should().HaveCount(3).And.OnlyContain(i => !i.IsNearby);
        everywhere.Items.Should().HaveCount(3).And.OnlyContain(i => !i.IsNearby);
    }

    [Fact]
    public async Task Search_ShouldSortByTheTotal_WithVenuesWithoutAPriceLast()
    {
        // Arrange
        await AddVenueAsync("Ista cena, starija", offerings: [Flat(18_000)]);
        await AddVenueAsync("Skuplja", offerings: [PerChild(1000)]);
        await AddVenueAsync("Ista cena, novija", offerings: [PerChild(900)]);
        await AddVenueAsync("Bez paketa", offerings: []);

        // Act & Assert
        Names(await SearchAsync("children=20&sort=Price"))
            .Should().Equal("Ista cena, novija", "Ista cena, starija", "Skuplja", "Bez paketa");
        Names(await SearchAsync("children=20&sort=Recommended"))
            .Should().Equal("Bez paketa", "Ista cena, novija", "Skuplja", "Ista cena, starija");
    }

    [Fact]
    public async Task Search_ShouldReturnEachVenueOnce_AcrossPages()
    {
        // Arrange: all created at the same moment and with the same price, so only the ID tells them apart
        for (int i = 1; i <= 5; i++)
        {
            await AddVenueAsync($"Prostor {i}");
        }

        await DbContext.Database.ExecuteSqlAsync($"UPDATE providers SET created_at_utc = now() WHERE city_id = {_cityId}");

        // Act
        List<PagedResponse<ProviderSearchResponse>> pages = [];
        for (int page = 1; page <= 4; page++)
        {
            pages.Add(await SearchAsync($"children=10&sort=Price&page={page}&pageSize=2"));
        }

        // Assert
        pages.Select(p => p.Items.Count).Should().Equal(2, 2, 1, 0);
        pages.SelectMany(p => p.Items).Select(i => i.Id).Should().HaveCount(5).And.OnlyHaveUniqueItems();
        pages.Should().OnlyContain(p => p.TotalCount == 5 && p.PageSize == 2);
        pages.Select(p => p.Page).Should().Equal(1, 2, 3, 4);
    }

    [Fact]
    public async Task Search_ShouldReturnAnEmptyPage_WhenNothingMatches()
    {
        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchAsync($"page={int.MaxValue}&pageSize=50");

        // Assert
        page.Items.Should().BeEmpty();
        page.TotalCount.Should().Be(0);
    }

    [Theory]
    [InlineData("children=0", "General.Validation")]
    [InlineData("budget=20000", "General.Validation")]
    [InlineData("sort=Price", "General.Validation")]
    [InlineData("pageSize=51", "General.Validation")]
    [InlineData("text=igra%00onica", "General.Validation")]
    [InlineData("districts=centar&districts=liman", "Search.UnknownDistrict")] // liman is in Novi Sad
    [InlineData("amenities=parking&amenities=nepostojeci", "Search.UnknownAmenity")]
    [InlineData("children=mnogo", "General.BadRequest")]
    [InlineData("ages=From5", "General.BadRequest")]
    [InlineData("sort=Rating", "General.BadRequest")]
    public async Task Search_ShouldFail_WhenAValueIsInvalid(string query, string errorCode)
    {
        // Act
        HttpResponseMessage response = await HttpClient.GetAsync($"providers/search?city={CitySlug}&category=Venue&{query}");

        // Assert
        await ShouldFailWith(response, HttpStatusCode.BadRequest, errorCode);
    }

    [Theory]
    [InlineData("category=Venue")]
    [InlineData($"city={CitySlug}")]
    public async Task Search_ShouldFail_WhenCityOrCategoryIsMissing(string query)
    {
        // Act
        HttpResponseMessage response = await HttpClient.GetAsync($"providers/search?{query}");

        // Assert
        await ShouldFailWith(response, HttpStatusCode.BadRequest, "General.BadRequest");
    }

    [Theory]
    [InlineData("sr", "Centar", "Palić", "Dvorište")]
    [InlineData("en", "City Centre", "Palić", "Outdoor area")]
    [InlineData("ru", "Центр", "Палич", "Открытая площадка")]
    public async Task Search_ShouldReturnWhatACardShows_InTheRequestLanguage(
        string language, string centerName, string farName, string firstAmenity)
    {
        // Arrange
        Guid id = await AddVenueAsync(
            "Kockica", _center, At(1), maxChildren: 30, maxAdults: 40, ages: (2, 12), amenities: ["trampolina", "parking", "dvoriste"], photos: 3);
        await SetAsync(id, "area_label = 'Centar 2'");
        await DbContext.Database.ExecuteSqlAsync($"UPDATE provider_media SET is_pending = TRUE WHERE provider_id = {id} AND position = 0");
        await AddVenueAsync("Bez slika", _far, At(10));
        Guid coverId = await DbContext.Providers.AsNoTracking().Where(p => p.Id == id)
            .SelectMany(p => p.Media).Where(m => m.Position == 1).Select(m => m.Id).SingleAsync();

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchAsync(language: language);

        // Assert: a waiting photo is never the cover, and only search filters are listed
        ProviderSearchResponse venue = page.Items.Single(i => i.Id == id);
        venue.Slug.Should().NotBeEmpty();
        venue.AreaLabel.Should().Be("Centar 2");
        venue.District!.Slug.Should().Be("centar");
        venue.District.Name.Should().Be(centerName);
        venue.Latitude.Should().BeApproximately(At(1).Latitude, 0.000001);
        venue.Longitude.Should().BeApproximately(Longitude, 0.000001);
        venue.Cover!.Id.Should().Be(coverId);
        venue.Cover.Url400.Should().EndWith($"providers/{id}/{coverId}/400.webp");
        (venue.MaxChildren, venue.MaxAdults, venue.MinAge, venue.MaxAge).Should().Be((30, 40, 2, 12));
        venue.Amenities.Select(a => a.Slug).Should().Equal("dvoriste", "parking");
        venue.Amenities[0].Name.Should().Be(firstAmenity);

        ProviderSearchResponse other = page.Items.Single(i => i.Id != id);
        other.District!.Name.Should().Be(farName);
        other.Cover.Should().BeNull();
        other.Amenities.Should().BeEmpty();
    }

    [Theory]
    [InlineData("Čarobna šuma", "čarobna šuma")]
    [InlineData("Čarobna šuma", "CAROBNA SUMA")]
    [InlineData("Čarobna šuma", "Чаробна шума")]
    [InlineData("Чаробна шума", "carobna suma")]
    [InlineData("Čarobna šuma", "suma carobna")]
    [InlineData("Čarobna šuma", "\"carobna suma\"")]
    [InlineData("Čarobna šuma", "bazen or suma")]
    [InlineData("Rođendan", "rođendan")]
    [InlineData("Rođendan", "rodjendan")]
    [InlineData("Rodjendan", "rođendan")]
    [InlineData("Rođendan", "rodendan")]
    [InlineData("Rođendan", "РОЂЕНДАН")]
    [InlineData("Rođendani", "rodjendan")]
    [InlineData("Igraonica", "igraonice")]
    [InlineData("Igraonica u Limanu", "liman")]
    [InlineData("Mike's Kids", "mikes")]
    [InlineData("Mike’s Kids", "mike's")]
    [InlineData("Детская площадка", "detskaja ploscadka")]
    public async Task Search_ShouldFindTheName_InAnySpellingAndWordForm(string name, string text)
    {
        // Arrange
        await AddVenueAsync(name);
        await AddVenueAsync("Kockica");

        // Act & Assert
        Names(await SearchTextAsync(text)).Should().Equal(name);
    }

    [Theory]
    [InlineData("carobna kockica")]
    [InlineData("\"suma carobna\"")]
    [InlineData("carobna -suma")]
    [InlineData("carob")]
    [InlineData("!!!")]
    public async Task Search_ShouldFindNothing_WhenTheTextDoesNotMatch(string text)
    {
        // Arrange
        await AddVenueAsync("Čarobna šuma");

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchTextAsync(text);

        // Assert
        page.Items.Should().BeEmpty();
        page.TotalCount.Should().Be(0);
    }

    [Fact]
    public async Task Search_ShouldKeepPhrasesInOrder_AndWithinOneField()
    {
        // Arrange: "bazen", "mali" and "park" are words the stemmer leaves as they are, so both indexed copies hold them
        await SetAsync(await AddVenueAsync("Mali bazen"), "area_label = 'Park', description = 'Klub'");

        // Act & Assert
        Names(await SearchTextAsync("\"mali bazen\"")).Should().Equal("Mali bazen");
        Names(await SearchTextAsync("\"bazen mali\"")).Should().BeEmpty();
        Names(await SearchTextAsync("\"bazen park\"")).Should().BeEmpty();
        Names(await SearchTextAsync("\"park klub\"")).Should().BeEmpty();
    }

    [Theory]
    [InlineData("  ")]
    [InlineData("")]
    public async Task Search_ShouldIgnoreTheText_WhenItIsBlank(string text)
    {
        // Arrange
        await AddVenueAsync("Kockica");

        // Act & Assert
        Names(await SearchTextAsync(text)).Should().Equal("Kockica");
    }

    [Theory]
    [InlineData("\"kockica")]
    [InlineData("kockica & | ! ( ) : * <-> \\ '")]
    public async Task Search_ShouldNotFail_WhenTheTextHasSymbols(string text)
    {
        // Arrange
        await AddVenueAsync("Kockica");

        // Act & Assert
        Names(await SearchTextAsync(text)).Should().Equal("Kockica");
    }

    [Fact]
    public async Task Search_ShouldOrderByWhereTheTextIsFound_AfterTheChosenDistricts()
    {
        // Arrange: from the best match to the worst, so newest first would turn them around
        await AddVenueAsync("Bazen", offerings: [PerChild(1000)]);
        await SetAsync(await AddVenueAsync("Oblast", offerings: [PerChild(900)]), "area_label = 'Bazen'");
        await SetAsync(await AddVenueAsync("Opis", offerings: [PerChild(1000)]), "description = 'Imamo i bazen'");
        await AddVenueAsync("Bazen blizu", _far, At(2.4), offerings: [PerChild(1000)]);
        await AddVenueAsync("Kockica");

        // Act & Assert
        Names(await SearchTextAsync("bazen", "districts=centar")).Should().Equal("Bazen", "Oblast", "Opis", "Bazen blizu");
        Names(await SearchTextAsync("bazen", "districts=centar&children=20&sort=Price"))
            .Should().Equal("Oblast", "Bazen", "Opis", "Bazen blizu");
    }

    [Fact]
    public async Task Search_ShouldNeedEveryWord_InAnyOfTheFields()
    {
        // Arrange
        await SetAsync(await AddVenueAsync("Kockica"), "area_label = 'Liman 2', description = 'Igraonica sa trampolinom'");
        await SetAsync(await AddVenueAsync("Zvezdica"), "area_label = 'Liman 2'");

        // Act & Assert
        Names(await SearchTextAsync("trampolinom liman kockica")).Should().Equal("Kockica");
    }

    [Fact]
    public async Task Search_ShouldCombineTheText_WithFiltersVisibilityAndPaging()
    {
        // Arrange
        await AddVenueAsync("Bazen 1");
        await AddVenueAsync("Bazen 2");
        await AddVenueAsync("Bazen 3");
        await AddVenueAsync("Bazen mali", maxChildren: 10);
        await SetAsync(await AddVenueAsync("Bazen skriveni"), "hidden_at_utc = now(), hidden_reason = 'Test'");
        await AddVenueAsync("Kockica");

        // Act
        PagedResponse<ProviderSearchResponse> first = await SearchTextAsync("bazen", "children=20&pageSize=2");
        PagedResponse<ProviderSearchResponse> second = await SearchTextAsync("bazen", "children=20&pageSize=2&page=2");

        // Assert
        Names(first).Should().Equal("Bazen 3", "Bazen 2");
        Names(second).Should().Equal("Bazen 1");
        first.TotalCount.Should().Be(3);
        second.TotalCount.Should().Be(3);
    }

    [Theory]
    [InlineData("description = 'Opis'", 0, 0, false)]
    [InlineData("", 6, 0, false)]
    [InlineData("", 0, 3, false)]
    [InlineData("", 0, 0, true)]
    [InlineData("transit_note = 'Bus 7'", 0, 0, false)]
    [InlineData("parking_note = 'Ispred'", 0, 0, false)]
    [InlineData(AllAnswers, 0, 0, false)]
    public async Task Search_ShouldPutAMoreCompleteProfileFirst(string assignments, int photos, int amenities, bool highlight)
    {
        // Arrange
        await AddProfileAsync("Popunjena", assignments, photos, amenities, highlight);
        await AddVenueAsync("Novija");

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchAsync();

        // Assert
        Names(page).Should().Equal("Popunjena", "Novija");
    }

    [Theory]
    [InlineData("", 5, 0)]
    [InlineData("", 0, 2)]
    [InlineData("venue_own_cake = 'Free', venue_own_food_and_drinks = 'Free', venue_party = 'Private', venue_card_payment = false", 0, 0)]
    [InlineData("pending_description = 'Opis', pending_description_set = true, changes_submitted_at_utc = now()", 0, 0)]
    public async Task Search_ShouldNotCountAPart_WhenItIsNotCompleteOrNotLive(string assignments, int photos, int amenities)
    {
        // Arrange
        await AddProfileAsync("Nepotpuna", assignments, photos, amenities);
        await AddVenueAsync("Novija");

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchAsync();

        // Assert
        Names(page).Should().Equal("Novija", "Nepotpuna");
    }

    [Fact]
    public async Task Search_ShouldNotCountAPhoto_WhenItWaitsForTheAdmin()
    {
        // Arrange
        Guid id = await AddVenueAsync("Slika na cekanju", photos: 6);
        await DbContext.Database.ExecuteSqlAsync(
            $"UPDATE provider_media SET is_pending = true WHERE provider_id = {id} AND position = 5");
        await AddVenueAsync("Novija");

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchAsync();

        // Assert
        Names(page).Should().Equal("Novija", "Slika na cekanju");
    }

    [Fact]
    public async Task Search_ShouldPutRecentlyChangedClaimedProfilesFirst()
    {
        // Arrange
        await SetLastChangeAsync(await AddVenueAsync("89 dana"), profileDays: 89, offeringDays: 400);
        await SetLastChangeAsync(await AddVenueAsync("91 dan"), profileDays: 91, offeringDays: 400);
        await SetLastChangeAsync(await AddVenueAsync("179 dana"), profileDays: 179, offeringDays: 400);
        await SetLastChangeAsync(await AddVenueAsync("181 dan"), profileDays: 181, offeringDays: 400);
        await AddVenueAsync("Nepreuzeta");

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchAsync();

        // Assert
        Names(page).Should().Equal("89 dana", "179 dana", "91 dan", "Nepreuzeta", "181 dan");
    }

    [Fact]
    public async Task Search_ShouldCountChangesToActiveOfferingsAsActivity()
    {
        // Arrange
        await SetLastChangeAsync(await AddVenueAsync("Nov paket"), profileDays: 400, offeringDays: 10);
        Guid archived = await AddVenueAsync("Arhiviran paket", offerings: [PerChild(1000), PerChild(2000)]);
        await SetLastChangeAsync(archived, profileDays: 400, offeringDays: 400);
        await DbContext.Database.ExecuteSqlAsync(
            $"UPDATE offerings SET archived_at_utc = now(), updated_at_utc = now() WHERE provider_id = {archived} AND price = 2000");

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchAsync();

        // Assert
        Names(page).Should().Equal("Nov paket", "Arhiviran paket");
    }

    [Fact]
    public async Task Search_ShouldPutAWellFilledUnclaimedProfile_BeforeAPoorActiveOne()
    {
        // Arrange
        await AddProfileAsync("Popunjena", $"description = 'Opis', parking_note = 'Ispred', {AllAnswers}", amenities: 3);
        await SetLastChangeAsync(await AddVenueAsync("Aktivna"), profileDays: 0, offeringDays: 0);

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchAsync();

        // Assert
        Names(page).Should().Equal("Popunjena", "Aktivna");
    }

    [Fact]
    public async Task Search_ShouldKeepTheNameFirst_AndLetAMuchBetterProfileLiftTheDescription()
    {
        // Arrange
        await AddVenueAsync("Bazen");
        await SetAsync(await AddVenueAsync("Oblast"), "area_label = 'Bazen'");
        await AddBestProfileAsync("Opis", "description = 'Imamo i bazen'");

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchTextAsync("bazen");

        // Assert
        Names(page).Should().Equal("Bazen", "Opis", "Oblast");
    }

    [Fact]
    public async Task Search_ShouldFollowTheText_WhenTheBetterProfileMatchesInTheAreaLabel()
    {
        // Arrange
        await AddVenueAsync("Bazen");
        await SetAsync(await AddVenueAsync("Opis"), "description = 'Imamo i bazen'");
        await AddBestProfileAsync("Oblast", "description = 'Klub', area_label = 'Bazen'");

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchTextAsync("bazen");

        // Assert
        Names(page).Should().Equal("Bazen", "Oblast", "Opis");
    }

    [Fact]
    public async Task Search_ShouldOrderByTheProfile_WhenTheTextOnlyExcludesWords()
    {
        // Arrange
        await SetAsync(await AddVenueAsync("Popunjena"), "description = 'Opis'");
        await AddVenueAsync("Novija");
        await AddVenueAsync("Bazen");

        // Act
        PagedResponse<ProviderSearchResponse> page = await SearchTextAsync("-bazen");

        // Assert
        Names(page).Should().Equal("Popunjena", "Novija");
    }

    [Fact]
    public async Task Search_ShouldUseTheScore_OnlyAfterTheChosenDistrictsAndThePrice()
    {
        // Arrange
        await AddBestProfileAsync("Najbolja blizu", "description = 'Opis'", _far, At(2.4));
        await SetAsync(await AddVenueAsync("Popunjena"), "description = 'Opis'");
        await AddVenueAsync("Novija");
        await AddVenueAsync("Jeftina", offerings: [PerChild(900)]);

        // Act
        PagedResponse<ProviderSearchResponse> recommended = await SearchAsync("districts=centar&children=20");
        PagedResponse<ProviderSearchResponse> byPrice = await SearchAsync("districts=centar&children=20&sort=Price");
        List<string> paged = [];
        for (int number = 1; number <= 4; number++)
        {
            PagedResponse<ProviderSearchResponse> single =
                await SearchAsync($"districts=centar&children=20&pageSize=1&page={number}");
            single.TotalCount.Should().Be(4);
            paged.AddRange(Names(single));
        }

        // Assert
        Names(recommended).Should().Equal("Popunjena", "Jeftina", "Novija", "Najbolja blizu");
        Names(byPrice).Should().Equal("Jeftina", "Popunjena", "Novija", "Najbolja blizu");
        paged.Should().Equal(Names(recommended));
    }

    [Fact]
    public async Task Search_ShouldServeTheCachedPage_UntilTheLookupsTagIsRemoved()
    {
        // Arrange
        Guid id = await AddVenueAsync("Staro ime");
        await SearchAsync("children=20&districts=centar&districts=palic");
        await SetAsync(id, "name = 'Novo ime'");

        // Act: the second search means the same as the first
        PagedResponse<ProviderSearchResponse> cached = await SearchAsync("districts=palic&districts=centar&children=20&page=1");
        PagedResponse<ProviderSearchResponse> different = await SearchAsync("children=21&districts=centar&districts=palic");
        await ClearCacheAsync();
        PagedResponse<ProviderSearchResponse> cleared = await SearchAsync("children=20&districts=centar&districts=palic");

        // Assert
        Names(cached).Should().Equal("Staro ime");
        cached.TotalCount.Should().Be(1);
        cached.Items.Single().Estimate!.Total.Should().Be(20_000m);
        Names(different).Should().Equal("Novo ime");
        Names(cleared).Should().Equal("Novo ime");
    }

    [Fact]
    public async Task Search_ShouldCacheEachLanguageApart()
    {
        // Arrange
        await AddVenueAsync("Kockica");

        // Act
        string[] first = [await DistrictNameAsync("sr"), await DistrictNameAsync("en"), await DistrictNameAsync("ru")];
        string[] second = [await DistrictNameAsync("sr"), await DistrictNameAsync("en"), await DistrictNameAsync("ru")];

        // Assert
        first.Should().Equal("Centar", "City Centre", "Центр");
        second.Should().Equal(first);

        async Task<string> DistrictNameAsync(string language) =>
            (await SearchAsync(language: language)).Items.Single().District!.Name;
    }

    [Fact]
    public async Task Search_ShouldFollowTheOpenCategories_OnceTheLookupsTagIsRemoved()
    {
        // Arrange
        await AddVenueAsync("Kockica");
        await SearchAsync();

        // Act
        await CloseCategoryAsync();
        await ClearCacheAsync();
        HttpResponseMessage closed = await GetSearchAsync();
        await OpenCategoryAsync();
        await ClearCacheAsync();
        PagedResponse<ProviderSearchResponse> opened = await SearchAsync();

        // Assert
        await ShouldFailWith(closed, HttpStatusCode.NotFound, "Search.CategoryNotOpen");
        Names(opened).Should().Equal("Kockica");
    }

    [Fact]
    public async Task Search_ShouldCheckAgain_AfterItFailed()
    {
        // Arrange: nothing removes the tag between a failed search and the next one
        await AddVenueAsync("Kockica");
        await CloseCategoryAsync();
        HttpResponseMessage closed = await GetSearchAsync();
        await OpenCategoryAsync();
        HttpResponseMessage unknownDistrict = await GetSearchAsync("districts=centar&districts=novi");
        HttpResponseMessage unknownAmenity = await GetSearchAsync("amenities=nova-pogodnost");

        // Act
        PagedResponse<ProviderSearchResponse> opened = await SearchAsync();
        DbContext.Districts.Add(District.Create(_cityId, "novi", LocalizedText.Create("Novi").Value, At(5)).Value);
        Amenity amenity = Amenity.Create("nova-pogodnost", LocalizedText.Create("Nova").Value, 1000, isSearchFilter: false).Value;
        DbContext.Amenities.Add(amenity);
        await DbContext.SaveChangesAsync();
        HttpResponseMessage knownDistrict = await GetSearchAsync("districts=centar&districts=novi");
        HttpResponseMessage knownAmenity = await GetSearchAsync("amenities=nova-pogodnost");
        await DbContext.Database.ExecuteSqlAsync($"DELETE FROM amenities WHERE id = {amenity.Id}");

        // Assert
        await ShouldFailWith(closed, HttpStatusCode.NotFound, "Search.CategoryNotOpen");
        await ShouldFailWith(unknownDistrict, HttpStatusCode.BadRequest, "Search.UnknownDistrict");
        await ShouldFailWith(unknownAmenity, HttpStatusCode.BadRequest, "Search.UnknownAmenity");
        Names(opened).Should().Equal("Kockica");
        knownDistrict.StatusCode.Should().Be(HttpStatusCode.OK);
        knownAmenity.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Search_ShouldBeRefused_WhenItIsInvalidButAnEqualOneIsCached()
    {
        // Arrange
        await AddVenueAsync("Kockica");
        await SearchAsync("districts=centar");
        string tooLong = string.Join('&', Enumerable.Repeat("districts=centar", SearchProvidersQuery.MaxListLength + 1));

        // Act
        HttpResponseMessage response = await GetSearchAsync(tooLong);

        // Assert
        await ShouldFailWith(response, HttpStatusCode.BadRequest, "General.Validation");
    }

    /// <summary>A point this many kilometers north of the first district's center.</summary>
    private static GeoCoordinate At(double kilometers) =>
        GeoCoordinate.Create(Latitude + (kilometers * DegreesPerKilometer), Longitude).Value;

    private static OfferingTerms PerChild(decimal price, int min = 1, int? max = null, GroupDiscount? discount = null) =>
        new("Paket", PricingModel.PerChild, price, null, min, max, 120, [], null, discount, [], []);

    private static OfferingTerms Flat(decimal price, ExtraChildPrice? extraChild = null) =>
        new("Paket", PricingModel.Flat, price, null, 1, null, 120, [], extraChild, null, [], []);

    /// <summary>A published venue, newer than the ones added before it. By default it takes 50 children and has one offering.</summary>
    private async Task<Guid> AddVenueAsync(
        string name,
        District? district = null,
        GeoCoordinate? location = null,
        int maxChildren = 50,
        int? maxAdults = null,
        (int From, int To)? ages = null,
        BringOwnRule? own = null,
        string[]? amenities = null,
        OfferingTerms[]? offerings = null,
        int photos = 0)
    {
        DateTime createdAtUtc = DateTime.UtcNow.AddDays(-1).AddMinutes(_created++);
        Provider provider = Provider.Create(
            $"pretraga-{Guid.CreateVersion7():N}", name, ProviderCategory.Venue, null, Faker.Address.StreetAddress(), _cityId,
            district ?? _center, cityHasDistricts: true, location ?? At(0), null, isClaimed: false, createdAtUtc).Value;
        (int from, int to) = ages ?? (0, 18);
        List<Result> results = [provider.ChangeVenueDetails(VenueDetails.Create(maxChildren, maxAdults, from, to).Value, createdAtUtc)];

        if (own is not null)
        {
            int? fee = own == BringOwnRule.WithFee ? 500 : null;
            VenueAnswers answers = VenueAnswers.Create(own, fee, own, fee, null, null, null, null, null).Value;
            results.Add(provider.ChangeVenueAnswers(answers, [], createdAtUtc));
        }

        if (amenities is not null)
        {
            List<Amenity> chosen = await DbContext.Amenities.AsNoTracking().Where(a => amenities.Contains(a.Slug)).ToListAsync();
            chosen.Should().HaveCount(amenities.Length);
            results.Add(provider.ChangeAmenities(chosen, createdAtUtc));
        }

        for (int i = 0; i < photos; i++)
        {
            results.Add(provider.AddMedia(Guid.CreateVersion7(), 1600, 1200, requiresReview: false, createdAtUtc));
        }

        results.Should().OnlyContain(r => r.IsSuccess);
        DbContext.Providers.Add(provider);

        List<Offering> added = [];
        foreach (OfferingTerms terms in offerings ?? [PerChild(1000)])
        {
            added.Add(Offering.Create(provider, terms, added, createdAtUtc).Value);
        }

        DbContext.Offerings.AddRange(added);
        await DbContext.SaveChangesAsync();
        await SetAsync(provider.Id, "status = 'Published'");

        return provider.Id;
    }

    private const string AllAnswers =
        "venue_own_cake = 'Free', venue_own_food_and_drinks = 'Free', venue_party = 'Private', venue_card_payment = false, venue_own_animator = 'NotAllowed'";

    private async Task<Guid> AddProfileAsync(
        string name,
        string assignments,
        int photos = 0,
        int amenities = 0,
        bool highlight = false,
        District? district = null,
        GeoCoordinate? location = null)
    {
        string[] slugs = ["parking", "trampolina", "dvoriste"];
        Guid id = await AddVenueAsync(name, district, location, amenities: slugs[..amenities], photos: photos);

        if (assignments.Length > 0)
        {
            await SetAsync(id, assignments);
        }

        if (highlight)
        {
            Provider provider = await DbContext.Providers.SingleAsync(p => p.Id == id);
            await DbContext.Entry(provider).ReloadAsync();
            provider.ChangeHighlights([new HighlightText("star", "Istaknuto", null)], provider.UpdatedAtUtc).IsSuccess.Should().BeTrue();
            await DbContext.SaveChangesAsync();
        }

        return id;
    }

    /// <summary>A claimed profile with every point for completeness and activity; the assignments must set the description.</summary>
    private async Task AddBestProfileAsync(string name, string assignments, District? district = null, GeoCoordinate? location = null)
    {
        Guid id = await AddProfileAsync(
            name, $"{assignments}, parking_note = 'Ispred', {AllAnswers}", photos: 6, amenities: 3, highlight: true, district, location);
        await SetLastChangeAsync(id, profileDays: 0, offeringDays: 0);
    }

    /// <summary>Claims the profile and moves its last change and its offerings' this many days back.</summary>
    private async Task SetLastChangeAsync(Guid providerId, int profileDays, int offeringDays)
    {
        await DbContext.Database.ExecuteSqlAsync(
            $"UPDATE providers SET claimed_at_utc = now(), updated_at_utc = now() - make_interval(days => {profileDays}) WHERE id = {providerId}");
        await DbContext.Database.ExecuteSqlAsync(
            $"UPDATE offerings SET updated_at_utc = now() - make_interval(days => {offeringDays}) WHERE provider_id = {providerId}");
    }

    // Set directly, so these tests stay about search; the assignments are constants of this class
#pragma warning disable EF1002
    private Task SetAsync(Guid providerId, string assignments) =>
        DbContext.Database.ExecuteSqlRawAsync($"UPDATE providers SET {assignments} WHERE id = {{0}}", providerId);
#pragma warning restore EF1002

    private async Task<PagedResponse<ProviderSearchResponse>> SearchAsync(string query = "", string language = "sr")
    {
        var request = new HttpRequestMessage(HttpMethod.Get, $"providers/search?city={CitySlug}&category=Venue&{query}");
        request.Headers.Add("Accept-Language", language);
        HttpResponseMessage response = await HttpClient.SendAsync(request);
        response.StatusCode.Should().Be(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());

        return (await response.Content.ReadFromJsonAsync<PagedResponse<ProviderSearchResponse>>(JsonOptions))!;
    }

    private Task<HttpResponseMessage> GetSearchAsync(string query = "") =>
        HttpClient.GetAsync($"providers/search?city={CitySlug}&category=Venue&{query}");

    private async Task ClearCacheAsync() => await _cache.RemoveByTagAsync(LookupsCache.Tag);

    private Task OpenCategoryAsync() => DbContext.Database.ExecuteSqlAsync(
        $"INSERT INTO city_categories (city_id, category, opened_at_utc) VALUES ({_cityId}, 'Venue', now())");

    private Task CloseCategoryAsync() =>
        DbContext.Database.ExecuteSqlAsync($"DELETE FROM city_categories WHERE city_id = {_cityId}");

    private Task<PagedResponse<ProviderSearchResponse>> SearchTextAsync(string text, string query = "") =>
        SearchAsync($"text={Uri.EscapeDataString(text)}&{query}");

    private static IEnumerable<string> Names(PagedResponse<ProviderSearchResponse> page) => page.Items.Select(i => i.Name);

    private static async Task ShouldFailWith(HttpResponseMessage response, HttpStatusCode statusCode, string errorCode)
    {
        response.StatusCode.Should().Be(statusCode);
        ProblemDetails? problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        problem!.Title.Should().Be(errorCode);
    }
}
