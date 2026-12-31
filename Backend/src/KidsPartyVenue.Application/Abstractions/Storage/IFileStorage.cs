namespace KidsPartyVenue.Application.Abstractions.Storage;

/// <summary>
/// Public, immutable image files. A key looks like <c>providers/{id}/{id}/800.webp</c>: segments of lowercase letters,
/// digits and hyphens. Any other key throws <see cref="ArgumentException"/>.
/// </summary>
public interface IFileStorage
{
    /// <summary>Stores a new file. Throws when the key is already used, because browsers keep a file for a year.</summary>
    Task SaveAsync(string key, Stream content, CancellationToken cancellationToken = default);

    /// <summary>Does nothing when the file doesn't exist, so it can be retried.</summary>
    Task DeleteAsync(string key, CancellationToken cancellationToken = default);

    /// <summary>The public address of the file. It isn't checked that the file exists.</summary>
    string GetUrl(string key);
}
