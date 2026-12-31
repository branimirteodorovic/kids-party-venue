using System.Data.Common;
using Dapper;
using KidsPartyVenue.Application.Abstractions.Localization;
using KidsPartyVenue.Application.Abstractions.Storage;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Data;
using KidsPartyVenue.Application.Lookups;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Offerings;
using KidsPartyVenue.Application.Paging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Offerings;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.SearchProviders;

internal sealed class SearchProvidersQueryHandler(
    IDbConnectionFactory dbConnectionFactory,
    ILanguageContext languageContext,
    IFileStorage fileStorage,
    IDateTimeProvider dateTimeProvider,
    ICacheService cacheService) : IQueryHandler<SearchProvidersQuery, PagedResponse<ProviderSearchResponse>>
{
    /// <summary>How far from a chosen district's center a venue outside it still counts as nearby.</summary>
    private const int NearbyMeters = 2_500;

    private const string PlaceSql = """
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

    // The page is joined to the count, so a page past the end still returns the total, in a row without a venue
    private static readonly string PageSql = $"""
        WITH venues AS (
            SELECT
                p.*,
                cardinality(@DistrictIds) > 0 AND (p.district_id = ANY(@DistrictIds)) IS NOT TRUE AS is_nearby,
                CASE WHEN @Text IS NOT NULL THEN ts_rank(p.search_vector, {ProviderTextSql.Query}) END AS text_rank,
                {ProviderRankingSql.LastChange} AS last_change_at_utc
            FROM providers p
            WHERE p.city_id = @CityId
              AND p.category = @Category
              AND {ProviderSql.PubliclyVisible}
              AND (@Text IS NULL OR p.search_vector @@ {ProviderTextSql.Query})
              AND (@Children IS NULL OR p.venue_max_children >= @Children)
              AND (@Adults IS NULL OR p.venue_max_adults IS NULL OR p.venue_max_adults >= @Adults)
              AND (cardinality(@AgesFrom) = 0 OR EXISTS (
                  SELECT 1 FROM unnest(@AgesFrom, @AgesTo) AS age (from_year, to_year)
                  WHERE p.venue_min_age <= age.to_year AND p.venue_max_age >= age.from_year))
              AND (NOT @OwnCake OR p.venue_own_cake IN ('Free', 'WithFee'))
              AND (NOT @OwnFood OR p.venue_own_food_and_drinks IN ('Free', 'WithFee'))
              AND (
                  SELECT count(*) FROM provider_amenities pa
                  WHERE pa.provider_id = p.id AND pa.amenity_id = ANY(@AmenityIds)) = cardinality(@AmenityIds)
              AND (cardinality(@DistrictIds) = 0
                  OR p.district_id = ANY(@DistrictIds)
                  OR EXISTS (
                      SELECT 1 FROM districts d
                      WHERE d.id = ANY(@DistrictIds) AND ST_DWithin(p.location, d.center, @NearbyMeters)))
        ),
        matches AS (
            SELECT
                v.*,
                offer.id AS offering_id, offer.pricing_model, offer.price, offer.duration_minutes, offer.total
            FROM venues v
            LEFT JOIN LATERAL (
                SELECT o.id, o.pricing_model, o.price, o.duration_minutes, {OfferingSql.WeekdayTotal} AS total
                FROM offerings o
                WHERE o.provider_id = v.id
                  AND o.archived_at_utc IS NULL
                  AND (@Children IS NULL OR o.max_children IS NULL OR o.max_children >= @Children)
                  AND (@Budget IS NULL OR {OfferingSql.WeekdayTotal} <= @Budget)
                  AND (@PricePerChildFrom IS NULL OR {OfferingSql.PricePerChild} >= @PricePerChildFrom)
                  AND (@PricePerChildTo IS NULL OR {OfferingSql.PricePerChild} <= @PricePerChildTo)
                -- Without children every total is null, and per-child prices come before flat ones
                ORDER BY total, o.pricing_model = 'PerChild' DESC, o.price, o.position
                LIMIT 1
            ) offer ON TRUE
            WHERE offer.id IS NOT NULL
               OR (NOT @HasPriceFilter AND NOT EXISTS (
                   SELECT 1 FROM offerings o WHERE o.provider_id = v.id AND o.archived_at_utc IS NULL))
        ),
        ranked AS MATERIALIZED (
            SELECT
                s.*,
                row_number() OVER (
                    ORDER BY
                        CASE WHEN @SortByPrice THEN s.total END NULLS LAST,
                        s.is_nearby,
                        s.score DESC,
                        s.created_at_utc DESC,
                        s.id DESC
                ) AS rank
            FROM (SELECT p.*, {ProviderRankingSql.Score} AS score FROM matches p) s
        )
        SELECT
            total.count AS {nameof(ResultRow.TotalCount)},
            m.id AS {nameof(ResultRow.Id)},
            m.slug AS {nameof(ResultRow.Slug)},
            m.name AS {nameof(ResultRow.Name)},
            m.area_label AS {nameof(ResultRow.AreaLabel)},
            m.is_nearby AS {nameof(ResultRow.IsNearby)},
            ST_Y(m.location::geometry) AS {nameof(ResultRow.Latitude)},
            ST_X(m.location::geometry) AS {nameof(ResultRow.Longitude)},
            m.venue_max_children AS {nameof(ResultRow.MaxChildren)},
            m.venue_max_adults AS {nameof(ResultRow.MaxAdults)},
            m.venue_min_age AS {nameof(ResultRow.MinAge)},
            m.venue_max_age AS {nameof(ResultRow.MaxAge)},
            m.offering_id AS {nameof(ResultRow.OfferingId)},
            m.pricing_model AS {nameof(ResultRow.PricingModel)},
            m.price AS {nameof(ResultRow.Price)},
            m.duration_minutes AS {nameof(ResultRow.DurationMinutes)},
            m.total AS {nameof(ResultRow.Total)}
        FROM (SELECT count(*)::int AS count FROM ranked) total
        LEFT JOIN ranked m ON m.rank > @Offset AND m.rank <= @Offset + @PageSize
        ORDER BY m.rank;
        """;

    private const string DetailsSql = $"""
        SELECT p.id AS {nameof(DistrictRow.ProviderId)}, d.id AS {nameof(DistrictRow.Id)}, d.slug AS {nameof(DistrictRow.Slug)},
               d.name AS {nameof(DistrictRow.Name)}
        FROM providers p
        JOIN (SELECT id, slug, {LookupSql.Name} AS name FROM districts) d ON d.id = p.district_id
        WHERE p.id = ANY(@ProviderIds);

        SELECT DISTINCT ON (provider_id) provider_id AS {nameof(ProviderMediaRow.ProviderId)}, {ProviderMediaRow.Columns}
        FROM provider_media
        WHERE provider_id = ANY(@ProviderIds) AND NOT is_pending
        ORDER BY provider_id, position;

        SELECT pa.provider_id AS {nameof(AmenityRow.ProviderId)}, a.id AS {nameof(AmenityRow.Id)}, a.slug AS {nameof(AmenityRow.Slug)},
               {LookupSql.Name} AS {nameof(AmenityRow.Name)}
        FROM provider_amenities pa
        JOIN amenities a ON a.id = pa.amenity_id
        WHERE pa.provider_id = ANY(@ProviderIds) AND a.is_search_filter
        ORDER BY a.sort_order, a.slug;
        """;

    public async Task<Result<PagedResponse<ProviderSearchResponse>>> Handle(
        SearchProvidersQuery query,
        CancellationToken cancellationToken)
    {
        string language = languageContext.Current.ToCode();
        string key = ProviderSearchCache.Key(query, language);
        SearchOutcome outcome = await cacheService.GetOrCreateAsync(
            key,
            token => LoadAsync(query, language, token),
            ProviderSearchCache.Expiration,
            [LookupsCache.Tag],
            cancellationToken);

        if (outcome.Page is null)
        {
            // Removed right after, so a city that opens shows up at once
            await cacheService.RemoveAsync(key, cancellationToken);
            return Result.Failure<PagedResponse<ProviderSearchResponse>>(outcome.Error!);
        }

        return outcome.Page;
    }

    private async ValueTask<SearchOutcome> LoadAsync(
        SearchProvidersQuery query,
        string language,
        CancellationToken cancellationToken)
    {
        await using DbConnection dbConnection = await dbConnectionFactory.OpenConnectionAsync();

        Result<Place> place = await ResolvePlaceAsync(dbConnection, query, cancellationToken);
        if (place.IsFailure)
        {
            return new SearchOutcome(null, place.Error);
        }

        AgeGroupRange[] ages = [.. query.Ages.Select(AgeGroupRange.Of)];
        List<ResultRow> rows =
        [
            .. await dbConnection.QueryAsync<ResultRow>(new CommandDefinition(
                PageSql,
                new
                {
                    place.Value.CityId,
                    Category = query.Category.ToString(),
                    Text = string.IsNullOrWhiteSpace(query.Text) ? null : query.Text,
                    query.Children,
                    query.Adults,
                    AgesFrom = ages.Select(a => a.From).ToArray(),
                    AgesTo = ages.Select(a => a.To).ToArray(),
                    query.OwnCake,
                    query.OwnFood,
                    place.Value.DistrictIds,
                    place.Value.AmenityIds,
                    NearbyMeters,
                    query.PricePerChildFrom,
                    query.PricePerChildTo,
                    query.Budget,
                    query.HasPriceFilter,
                    SortByPrice = query.Sort == ProviderSort.Price,
                    dateTimeProvider.UtcNow,
                    Offset = (query.Page - 1L) * query.PageSize,
                    query.PageSize
                },
                cancellationToken: cancellationToken))
        ];

        int totalCount = rows[0].TotalCount;
        rows.RemoveAll(r => r.Id is null);

        List<ProviderSearchResponse> items = rows.Count == 0 ? [] : await AddDetailsAsync(dbConnection, rows, language, cancellationToken);

        return new SearchOutcome(new PagedResponse<ProviderSearchResponse>(items, query.Page, query.PageSize, totalCount), null);
    }

    private static async Task<Result<Place>> ResolvePlaceAsync(
        DbConnection dbConnection,
        SearchProvidersQuery query,
        CancellationToken cancellationToken)
    {
        string[] districts = [.. query.Districts.Distinct()];
        string[] amenities = [.. query.Amenities.Distinct()];

        await using SqlMapper.GridReader grid = await dbConnection.QueryMultipleAsync(new CommandDefinition(
            PlaceSql,
            new { query.City, Category = query.Category.ToString(), Districts = districts, Amenities = amenities },
            cancellationToken: cancellationToken));

        Guid? cityId = await grid.ReadSingleOrDefaultAsync<Guid?>();
        Guid[] districtIds = [.. await grid.ReadAsync<Guid>()];
        Guid[] amenityIds = [.. await grid.ReadAsync<Guid>()];

        if (cityId is not Guid id)
        {
            return Result.Failure<Place>(SearchErrors.CategoryNotOpen);
        }

        if (districtIds.Length != districts.Length)
        {
            return Result.Failure<Place>(SearchErrors.UnknownDistrict);
        }

        return amenityIds.Length != amenities.Length
            ? Result.Failure<Place>(SearchErrors.UnknownAmenity)
            : new Place(id, districtIds, amenityIds);
    }

    private async Task<List<ProviderSearchResponse>> AddDetailsAsync(
        DbConnection dbConnection,
        List<ResultRow> rows,
        string language,
        CancellationToken cancellationToken)
    {
        await using SqlMapper.GridReader grid = await dbConnection.QueryMultipleAsync(new CommandDefinition(
            DetailsSql,
            new { ProviderIds = rows.Select(r => r.Id!.Value).ToArray(), Language = language },
            cancellationToken: cancellationToken));

        Dictionary<Guid, DistrictRow> districts = (await grid.ReadAsync<DistrictRow>()).ToDictionary(d => d.ProviderId);
        Dictionary<Guid, MediaResponse> covers = (await grid.ReadAsync<ProviderMediaRow>())
            .ToDictionary(m => m.ProviderId, m => m.ToResponse(m.ProviderId, fileStorage));
        ILookup<Guid, AmenityRow> amenities = (await grid.ReadAsync<AmenityRow>()).ToLookup(a => a.ProviderId);

        return [.. rows.Select(r => ToResponse(r, districts, covers, amenities))];
    }

    private static ProviderSearchResponse ToResponse(
        ResultRow row,
        Dictionary<Guid, DistrictRow> districts,
        Dictionary<Guid, MediaResponse> covers,
        ILookup<Guid, AmenityRow> amenities)
    {
        Guid id = row.Id!.Value;

        return new ProviderSearchResponse
        {
            Id = id,
            Slug = row.Slug,
            Name = row.Name,
            AreaLabel = row.AreaLabel,
            District = districts.TryGetValue(id, out DistrictRow? district)
                ? new PublicDistrictResponse { Id = district.Id, Slug = district.Slug, Name = district.Name }
                : null,
            IsNearby = row.IsNearby,
            Latitude = row.Latitude,
            Longitude = row.Longitude,
            Cover = covers.GetValueOrDefault(id),
            MaxChildren = row.MaxChildren,
            MaxAdults = row.MaxAdults,
            MinAge = row.MinAge,
            MaxAge = row.MaxAge,
            Amenities = [.. amenities[id].Select(a => new PublicAmenityResponse { Id = a.Id, Slug = a.Slug, Name = a.Name })],
            PriceFrom = row.PricingModel is null
                ? null
                : new PriceFromResponse(Enum.Parse<PricingModel>(row.PricingModel), row.Price, row.DurationMinutes),
            Estimate = row is { OfferingId: Guid offeringId, Total: decimal total }
                ? new PriceEstimateResponse(offeringId, total)
                : null
        };
    }

    /// <summary>What a search found, or why it failed. This is what the cache holds.</summary>
    private sealed record SearchOutcome(PagedResponse<ProviderSearchResponse>? Page, Error? Error);

    private sealed record Place(Guid CityId, Guid[] DistrictIds, Guid[] AmenityIds);

    private sealed class ResultRow
    {
        public int TotalCount { get; init; }

        /// <summary>Null in the one row of a page without venues.</summary>
        public Guid? Id { get; init; }
        public string Slug { get; init; } = string.Empty;
        public string Name { get; init; } = string.Empty;
        public string? AreaLabel { get; init; }
        public bool IsNearby { get; init; }
        public double Latitude { get; init; }
        public double Longitude { get; init; }
        public int? MaxChildren { get; init; }
        public int? MaxAdults { get; init; }
        public int? MinAge { get; init; }
        public int? MaxAge { get; init; }
        public Guid? OfferingId { get; init; }
        public string? PricingModel { get; init; }
        public decimal Price { get; init; }
        public int DurationMinutes { get; init; }
        public decimal? Total { get; init; }
    }

    private sealed class DistrictRow
    {
        public Guid ProviderId { get; init; }
        public Guid Id { get; init; }
        public string Slug { get; init; } = string.Empty;
        public string Name { get; init; } = string.Empty;
    }

    private sealed class AmenityRow
    {
        public Guid ProviderId { get; init; }
        public Guid Id { get; init; }
        public string Slug { get; init; } = string.Empty;
        public string Name { get; init; } = string.Empty;
    }
}
