using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Infrastructure.Database;
using Microsoft.EntityFrameworkCore;

namespace KidsPartyVenue.Infrastructure.Providers;

internal sealed class SearchLogRepository(KidsPartyVenueDbContext context) : ISearchLogRepository
{
    public Task AddOrReplaceAsync(SearchLogEntry entry, CancellationToken cancellationToken)
    {
        Guid[] districtIds = [.. entry.DistrictIds];
        Guid[] amenityIds = [.. entry.AmenityIds];
        string[] ages = [.. entry.Ages.Select(a => a.ToString())];

        // The interpolated values are sent as parameters
        return context.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO search_log_entries (
                id, search_id, searched_at_utc, city_id, category, district_ids, amenity_ids, ages, children, adults,
                own_cake, own_food, price_per_child_from, price_per_child_to, budget, has_text, language, result_count)
            VALUES (
                {entry.Id}, {entry.SearchId}, {entry.SearchedAtUtc}, {entry.CityId}, {entry.Category.ToString()},
                {districtIds}, {amenityIds}, {ages}, {entry.Children}, {entry.Adults},
                {entry.OwnCake}, {entry.OwnFood}, {entry.PricePerChildFrom}, {entry.PricePerChildTo}, {entry.Budget},
                {entry.HasText}, {entry.Language.ToCode()}, {entry.ResultCount})
            ON CONFLICT (search_id) DO UPDATE SET
                city_id = excluded.city_id,
                category = excluded.category,
                district_ids = excluded.district_ids,
                amenity_ids = excluded.amenity_ids,
                ages = excluded.ages,
                children = excluded.children,
                adults = excluded.adults,
                own_cake = excluded.own_cake,
                own_food = excluded.own_food,
                price_per_child_from = excluded.price_per_child_from,
                price_per_child_to = excluded.price_per_child_to,
                budget = excluded.budget,
                has_text = excluded.has_text,
                language = excluded.language,
                result_count = excluded.result_count
            WHERE search_log_entries.result_count > 0
            """,
            cancellationToken);
    }
}
