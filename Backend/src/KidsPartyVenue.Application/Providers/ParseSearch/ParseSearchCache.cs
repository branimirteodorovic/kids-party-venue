using System.Security.Cryptography;
using System.Text.Json;

namespace KidsPartyVenue.Application.Providers.ParseSearch;

/// <summary>
/// Cached filters, so the same words don't cost a second model call. They carry the lookups tag, because they depend on the
/// open categories, the districts and the amenities.
/// </summary>
internal static class ParseSearchCache
{
    public static readonly TimeSpan Expiration = TimeSpan.FromDays(1);

    /// <summary>The same key for texts that differ only in case and spaces. It is hashed, so that no parent's text ends up in it.</summary>
    public static string Key(ParseSearchQuery query, string languageCode)
    {
        string hash = Convert.ToHexStringLower(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(
            new { query.City, query.Category, Text = CollapseSpaces(query.Text).ToLowerInvariant() })));

        return $"search-text:{languageCode}:{hash}";
    }

    public static string CollapseSpaces(string text) =>
        string.Join(' ', text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
}
