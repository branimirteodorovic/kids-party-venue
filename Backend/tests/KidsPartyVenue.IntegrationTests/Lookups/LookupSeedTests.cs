using System.Data.Common;
using AwesomeAssertions;
using Dapper;
using KidsPartyVenue.Application.Data;
using KidsPartyVenue.Application.Providers;
using KidsPartyVenue.Domain.Amenities;
using KidsPartyVenue.Domain.Cities;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Slugs;
using KidsPartyVenue.Infrastructure.Identity;
using KidsPartyVenue.IntegrationTests.Abstractions;
using Microsoft.AspNetCore.Builder;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Lookups;

public sealed class LookupSeedTests(IntegrationTestWebAppFactory factory) : BaseIntegrationTest(factory)
{
    // 145 units outside Kosovo and Metohija and 29 in it, as the Law on Territorial Organization lists them
    private const int RegisteredUnits = 174;

    private readonly IntegrationTestWebAppFactory _factory = factory;

    [Fact]
    public async Task Migration_ShouldSeedEveryCity_WithACenterInsideSerbia()
    {
        // Act
        List<City> cities = await DbContext.Cities.AsNoTracking().ToListAsync();

        // Assert
        cities.Should().HaveCount(RegisteredUnits);
        cities.Select(c => c.Slug).Should().OnlyHaveUniqueItems();
        cities.Should().AllSatisfy(c =>
        {
            c.Name.Sr.Should().NotBeNullOrWhiteSpace();
            c.Center.Latitude.Should().BeInRange(41.8, 46.2);
            c.Center.Longitude.Should().BeInRange(18.8, 23.1);
        });
        cities.Select(c => c.Slug).Should().Contain(["novi-sad", "beograd", "nis", "pristina", "kosovska-mitrovica"]);
        cities.Single(c => c.Slug == "beograd").Name.En.Should().Be("Belgrade");
    }

    [Fact]
    public async Task Migration_ShouldSeedLocativeNames_ForNoviSadOnly()
    {
        // Act
        List<City> withLocative = await DbContext.Cities.AsNoTracking().Where(c => c.LocativeName != null).ToListAsync();

        // Assert
        City noviSad = withLocative.Should().ContainSingle().Subject;
        noviSad.Slug.Should().Be(DevelopmentSeeder.NoviSadSlug);
        noviSad.LocativeName!.Sr.Should().Be("Novom Sadu");
        noviSad.LocativeName.En.Should().Be("Novi Sad");
        noviSad.LocativeName.Ru.Should().Be("Нови-Саде");
    }

    [Fact]
    public async Task Migration_ShouldSeedNoviSadDistrictsAndAmenities()
    {
        // Arrange
        City noviSad = await DbContext.Cities.AsNoTracking().SingleAsync(c => c.Slug == DevelopmentSeeder.NoviSadSlug);

        // Act
        List<District> districts = await DbContext.Districts.AsNoTracking().ToListAsync();
        List<Amenity> amenities = await DbContext.Amenities.AsNoTracking().OrderBy(a => a.SortOrder).ToListAsync();

        // Assert
        districts.Should().HaveCount(28).And.OnlyContain(d => d.CityId == noviSad.Id);
        districts.Select(d => d.Slug).Should().Contain(["liman", "petrovaradin", "avijaticarsko-naselje"]);
        amenities.Should().HaveCount(19);
        amenities.Select(a => a.Slug).Should().StartWith(["dvoriste", "parking", "klima-uredjaj"]);
    }

    [Fact]
    public async Task Migration_ShouldSeedDistrictCenters_WithinTheCitysSurroundings()
    {
        // Act
        List<string> tooFar = await DbContext.Database.SqlQuery<string>(
            $"""
            SELECT d.slug AS "Value"
            FROM districts d
            JOIN cities c ON c.id = d.city_id
            WHERE NOT ST_DWithin(d.center, c.center, 25000)
            """).ToListAsync();
        List<District> districts = await DbContext.Districts.AsNoTracking().ToListAsync();

        // Assert
        tooFar.Should().BeEmpty();
        districts.Select(d => d.Center).Should().OnlyHaveUniqueItems();
    }

    [Fact]
    public async Task Amenities_ShouldFlagExactlyTheSearchFilters_AndPutThemFirst()
    {
        // Act
        List<Amenity> amenities = await DbContext.Amenities.AsNoTracking().OrderBy(a => a.SortOrder).ToListAsync();

        // Assert
        amenities.Where(a => a.IsSearchFilter).Select(a => a.Slug).Should().Equal(
            ["dvoriste", "parking", "klima-uredjaj", "nepusacki-prostor", "odvojena-pusacka-zona", "poseban-prostor-za-roditelje", "sto-za-presvlacenje-beba", "prostor-za-dojenje"]);
        amenities.Take(8).Should().OnlyContain(a => a.IsSearchFilter);
        amenities.Select(a => a.SortOrder).Should().OnlyHaveUniqueItems();
    }

    [Theory]
    [InlineData("nepusacki-prostor", "Nepušački prostor", "Non-smoking", "Для некурящих")]
    [InlineData("odvojena-pusacka-zona", "Odvojena pušačka zona", "Separate smoking area", "Отдельная зона для курения")]
    [InlineData("poseban-prostor-za-roditelje", "Poseban prostor za roditelje", "Separate room for parents", "Отдельное помещение для родителей")]
    [InlineData("prostor-za-dojenje", "Prostor za dojenje", "Nursing room", "Комната для кормления")]
    [InlineData("hrana-ukljucena", "Hrana uključena", "Food included", "Еда включена")]
    [InlineData("animator-u-ceni", "Animator u ceni", "Animator included", "Аниматор включён в стоимость")]
    public async Task Amenities_ShouldIncludeTheNewOnes_InThreeLanguages(string slug, string sr, string en, string ru)
    {
        // Act
        Amenity amenity = await DbContext.Amenities.AsNoTracking().SingleAsync(a => a.Slug == slug);

        // Assert
        amenity.Name.Sr.Should().Be(sr);
        amenity.Name.En.Should().Be(en);
        amenity.Name.Ru.Should().Be(ru);
    }

    [Fact]
    public async Task FromName_ShouldGiveSeededSlug_ForEverySeededSerbianName()
    {
        // Act
        List<City> cities = await DbContext.Cities.AsNoTracking().ToListAsync();
        List<District> districts = await DbContext.Districts.AsNoTracking().ToListAsync();
        List<Amenity> amenities = await DbContext.Amenities.AsNoTracking().ToListAsync();

        // Assert
        cities.Should().AllSatisfy(c => UrlSlug.FromName(c.Name.Sr).Should().Be(c.Slug));
        districts.Should().AllSatisfy(d => UrlSlug.FromName(d.Name.Sr).Should().Be(d.Slug));
        amenities.Should().AllSatisfy(a => UrlSlug.FromName(a.Name.Sr).Should().Be(a.Slug));
    }

    [Fact]
    public async Task SearchText_ShouldUseTheLettersOfSlugs_ForEverySeededName()
    {
        // Arrange: the full alphabets too, because the names don't use every letter
        List<string> names = ["абвгдђежзијклљмнњопрстћуфхцчџш", "абвгдеёжзийклмнопрстуфхцчшщъыьэюя", "abcčćdđefghijklmnoprsštuvzž", "Mike's Mike’s"];
        names.AddRange([.. names.Select(n => n.ToUpperInvariant())]);
        names.AddRange((await DbContext.Cities.AsNoTracking().ToListAsync()).SelectMany(c => new[] { c.Name.Sr, c.Name.Ru }).OfType<string>());
        names.AddRange((await DbContext.Districts.AsNoTracking().ToListAsync()).SelectMany(d => new[] { d.Name.Sr, d.Name.Ru }).OfType<string>());
        names.AddRange((await DbContext.Amenities.AsNoTracking().ToListAsync()).SelectMany(a => new[] { a.Name.Sr, a.Name.Ru }).OfType<string>());

        // Act
        using IServiceScope scope = _factory.Services.CreateScope();
        await using DbConnection connection =
            await scope.ServiceProvider.GetRequiredService<IDbConnectionFactory>().OpenConnectionAsync();
        List<string> normalized =
        [
            .. await connection.QueryAsync<string>(
                $"SELECT {ProviderTextSql.Normalize("name")} FROM unnest(@Names) WITH ORDINALITY AS n (name, position) ORDER BY position",
                new { Names = names.ToArray() })
        ];

        // Assert
        normalized.Select(n => string.Concat(n.Where(char.IsLetterOrDigit)))
            .Should().Equal(names.Select(n => UrlSlug.FromName(n).Replace("-", "").Replace("dj", "d")));
    }

    [Fact]
    public async Task SeedDevelopmentData_ShouldOpenVenuesInNoviSadOnce_WhenItRunsAgain()
    {
        // Act: it already ran when the test host started
        await new ApplicationBuilder(_factory.Services).SeedDevelopmentDataAsync();

        // Assert
        List<City> open = await DbContext.Cities.AsNoTracking()
            .Include(c => c.Categories)
            .Where(c => c.Categories.Any())
            .ToListAsync();
        City noviSad = open.Should().ContainSingle().Subject;
        noviSad.Slug.Should().Be(DevelopmentSeeder.NoviSadSlug);
        noviSad.Categories.Should().ContainSingle().Which.Category.Should().Be(ProviderCategory.Venue);
    }
}
