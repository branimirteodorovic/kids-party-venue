using System.Data.Common;
using Dapper;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.SearchProviders;

/// <summary>The rows a search's city, districts and amenities stand for.</summary>
internal sealed record SearchPlace(Guid CityId, Guid[] DistrictIds, Guid[] AmenityIds)
{
    private const string Sql = """
        SELECT c.id
        FROM cities c
        JOIN city_categories cc ON cc.city_id = c.id
        WHERE c.slug = @City AND cc.category = @Category;

        SELECT d.id
        FROM districts d
        JOIN cities c ON c.id = d.city_id
        WHERE c.slug = @City AND d.slug = ANY(@Districts);

        SELECT id FROM amenities WHERE slug = ANY(@Amenities);
        """;

    /// <summary>Fails when the category isn't open in the city, or a district or an amenity is unknown.</summary>
    public static async Task<Result<SearchPlace>> ResolveAsync(
        DbConnection dbConnection,
        SearchProvidersQuery query,
        CancellationToken cancellationToken)
    {
        string[] districts = [.. query.Districts.Distinct()];
        string[] amenities = [.. query.Amenities.Distinct()];

        await using SqlMapper.GridReader grid = await dbConnection.QueryMultipleAsync(new CommandDefinition(
            Sql,
            new { query.City, Category = query.Category.ToString(), Districts = districts, Amenities = amenities },
            cancellationToken: cancellationToken));

        Guid? cityId = await grid.ReadSingleOrDefaultAsync<Guid?>();
        Guid[] districtIds = [.. await grid.ReadAsync<Guid>()];
        Guid[] amenityIds = [.. await grid.ReadAsync<Guid>()];

        if (cityId is not Guid id)
        {
            return Result.Failure<SearchPlace>(SearchErrors.CategoryNotOpen);
        }

        if (districtIds.Length != districts.Length)
        {
            return Result.Failure<SearchPlace>(SearchErrors.UnknownDistrict);
        }

        return amenityIds.Length != amenities.Length
            ? Result.Failure<SearchPlace>(SearchErrors.UnknownAmenity)
            : new SearchPlace(id, districtIds, amenityIds);
    }
}
