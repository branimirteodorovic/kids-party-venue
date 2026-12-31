using System.Text.RegularExpressions;

namespace KidsPartyVenue.Infrastructure.Storage;

/// <summary>The rules for keys, the same wherever the files are kept.</summary>
internal static partial class StorageKey
{
    /// <summary>The file types that can be stored and served, by extension.</summary>
    internal static readonly IReadOnlyDictionary<string, string> ContentTypes = new Dictionary<string, string>
    {
        [".webp"] = "image/webp"
    };

    internal static void ThrowIfInvalid(string key)
    {
        if (!Pattern().IsMatch(key) || !ContentTypes.ContainsKey(Path.GetExtension(key)))
        {
            throw new ArgumentException($"'{key}' is not a valid storage key.", nameof(key));
        }
    }

    [GeneratedRegex(@"\A[a-z0-9-]+(/[a-z0-9-]+)*\.[a-z0-9]+\z", RegexOptions.CultureInvariant)]
    private static partial Regex Pattern();
}
