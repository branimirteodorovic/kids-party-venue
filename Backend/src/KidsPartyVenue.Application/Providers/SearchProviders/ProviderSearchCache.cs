using System.Security.Cryptography;
using System.Text.Json;

namespace KidsPartyVenue.Application.Providers.SearchProviders;

/// <summary>
/// Cached search result pages. They carry the lookups tag, because they depend on the open categories and hold district and
/// amenity names. A change to a provider shows up once the page expires.
/// </summary>
internal static class ProviderSearchCache
{
    public static readonly TimeSpan Expiration = TimeSpan.FromMinutes(1);

    /// <summary>
    /// The same key for searches that mean the same. It is hashed, because a long search would pass the longest key the cache
    /// takes, and so that no parent's text ends up in a key. Every public property of the query is part of it.
    /// </summary>
    public static string Key(SearchProvidersQuery query, string languageCode)
    {
        SearchProvidersQuery normalized = query with
        {
            Text = string.IsNullOrWhiteSpace(query.Text) ? null : query.Text.Trim(),
            Ages = [.. query.Ages.Distinct().Order()],
            Districts = Normalize(query.Districts),
            Amenities = Normalize(query.Amenities),
            PricePerChildFrom = Normalize(query.PricePerChildFrom),
            PricePerChildTo = Normalize(query.PricePerChildTo),
            Budget = Normalize(query.Budget)
        };
        string hash = Convert.ToHexStringLower(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(normalized)));

        return $"provider-search:{languageCode}:{hash}";
    }

    // Amounts are whole dinars, but 800 and 800.0 are written differently
    private static decimal? Normalize(decimal? amount) => amount is null ? null : decimal.Truncate(amount.Value);

    private static string[] Normalize(IReadOnlyList<string> slugs) => [.. slugs.Distinct().Order(StringComparer.Ordinal)];
}
