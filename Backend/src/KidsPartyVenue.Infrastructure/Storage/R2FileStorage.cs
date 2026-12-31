using Amazon.S3;
using Amazon.S3.Model;
using KidsPartyVenue.Application.Abstractions.Storage;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.Infrastructure.Storage;

/// <summary>Keeps the files in a Cloudflare R2 bucket, for servers. Browsers read them through the CDN.</summary>
internal sealed class R2FileStorage(IAmazonS3 client, CloudflareCache cache, IOptions<MediaOptions> options) : IFileStorage
{
    public async Task SaveAsync(string key, Stream content, CancellationToken cancellationToken = default)
    {
        StorageKey.ThrowIfInvalid(key);

        // Read to the end first, so a stream that fails sends nothing. The files are small.
        using var buffer = new MemoryStream();
        await content.CopyToAsync(buffer, cancellationToken);
        buffer.Position = 0;

        var request = new PutObjectRequest
        {
            BucketName = options.Value.R2.Bucket,
            Key = key,
            InputStream = buffer,
            ContentType = StorageKey.ContentTypes[Path.GetExtension(key)],
            // Fails when the file exists, so of two saves at the same time only one succeeds
            IfNoneMatch = "*",
            // R2 doesn't support the streaming signature
            UseChunkEncoding = false
        };
        request.Headers.CacheControl = StorageExtensions.CacheControl;

        await client.PutObjectAsync(request, cancellationToken);
    }

    public async Task DeleteAsync(string key, CancellationToken cancellationToken = default)
    {
        string url = GetUrl(key);

        await client.DeleteObjectAsync(options.Value.R2.Bucket, key, cancellationToken);

        // Only after the delete, or a visitor in between would put the file back in the cache. Also when there was no
        // file, because this can be the retry after a failed purge.
        await cache.PurgeAsync(url, cancellationToken);
    }

    public string GetUrl(string key) => options.Value.GetUrl(key);
}
