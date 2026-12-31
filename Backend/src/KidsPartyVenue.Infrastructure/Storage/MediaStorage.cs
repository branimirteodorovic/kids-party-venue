namespace KidsPartyVenue.Infrastructure.Storage;

public enum MediaStorage
{
    /// <summary>A folder on the disk, served by the API. For development.</summary>
    Local,

    /// <summary>A Cloudflare R2 bucket, served through the Cloudflare CDN.</summary>
    R2
}
