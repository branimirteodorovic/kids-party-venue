using KidsPartyVenue.Application.Abstractions.Imaging;
using KidsPartyVenue.Application.Abstractions.Storage;

namespace KidsPartyVenue.Application.Providers;

/// <summary>
/// Where a photo's files are kept. The keys follow from the IDs, so the database stores neither keys nor URLs, and
/// moving the files (3.4) changes no rows.
/// </summary>
internal static class ProviderMediaFiles
{
    public static string Key(Guid providerId, Guid mediaId, int size) => $"providers/{providerId}/{mediaId}/{size}.webp";

    public static IEnumerable<string> Keys(Guid providerId, Guid mediaId) =>
        ImageVariant.Sizes.Select(size => Key(providerId, mediaId, size));

    public static string GetUrl(this IFileStorage storage, Guid providerId, Guid mediaId, int size) =>
        storage.GetUrl(Key(providerId, mediaId, size));
}
