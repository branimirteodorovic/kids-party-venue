using KidsPartyVenue.Application.Abstractions.Storage;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.Infrastructure.Storage;

/// <summary>Keeps the files in a folder on the disk, for development.</summary>
internal sealed class LocalFileStorage : IFileStorage
{
    private readonly Lock _moveLock = new();
    private readonly MediaOptions _options;

    public LocalFileStorage(IOptions<MediaOptions> options, IHostEnvironment environment)
    {
        _options = options.Value;
        RootPath = Path.GetFullPath(_options.LocalPath, environment.ContentRootPath);
        Directory.CreateDirectory(RootPath);
    }

    internal string RootPath { get; }

    public async Task SaveAsync(string key, Stream content, CancellationToken cancellationToken = default)
    {
        string path = GetPath(key);
        // Files that start with a dot are never served
        string temporaryPath = Path.Combine(RootPath, $".{Guid.CreateVersion7()}.tmp");

        try
        {
            await using (var file = new FileStream(temporaryPath, FileMode.CreateNew, FileAccess.Write))
            {
                await content.CopyToAsync(file, cancellationToken);
            }

            Directory.CreateDirectory(Path.GetDirectoryName(path)!);

            // Fails when the file exists. On Linux the check and the move are two steps, so without the lock two saves
            // at the same time could both succeed
            lock (_moveLock)
            {
                File.Move(temporaryPath, path, overwrite: false);
            }
        }
        finally
        {
            File.Delete(temporaryPath);
        }
    }

    public Task DeleteAsync(string key, CancellationToken cancellationToken = default)
    {
        string path = GetPath(key);

        // File.Delete ignores a missing file, but throws when its folder is missing
        if (File.Exists(path))
        {
            File.Delete(path);
        }

        return Task.CompletedTask;
    }

    public string GetUrl(string key) => _options.GetUrl(key);

    private string GetPath(string key)
    {
        StorageKey.ThrowIfInvalid(key);

        return Path.Combine(RootPath, key);
    }
}
