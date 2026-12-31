using System.ComponentModel.DataAnnotations;

namespace KidsPartyVenue.Infrastructure.Storage;

public sealed class R2Options : IValidatableObject
{
    /// <summary>The S3 address of the account. A bucket in the EU jurisdiction has its own.</summary>
    [Required] public string ServiceUrl { get; init; } = string.Empty;

    [Required] public string Bucket { get; init; } = string.Empty;
    [Required] public string AccessKeyId { get; init; } = string.Empty;
    [Required] public string SecretAccessKey { get; init; } = string.Empty;

    /// <summary>The Cloudflare zone of the media domain.</summary>
    [Required] public string ZoneId { get; init; } = string.Empty;

    /// <summary>A Cloudflare API token that may only purge the cache of the zone.</summary>
    [Required] public string PurgeToken { get; init; } = string.Empty;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        // Cloudflare also shows the address with the bucket at the end, which would end up in every key
        if (!Uri.TryCreate(ServiceUrl, UriKind.Absolute, out Uri? url)
            || url.Scheme != Uri.UriSchemeHttps
            || url.PathAndQuery != "/")
        {
            yield return new ValidationResult($"{nameof(ServiceUrl)} must be an absolute https URL without a path.", [nameof(ServiceUrl)]);
        }
    }
}
