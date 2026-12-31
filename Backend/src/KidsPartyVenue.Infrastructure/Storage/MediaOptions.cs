using System.ComponentModel.DataAnnotations;

namespace KidsPartyVenue.Infrastructure.Storage;

public sealed class MediaOptions : IValidatableObject
{
    public const string SectionName = "Media";

    /// <summary>The folder with the files. A relative path starts at the API's content root.</summary>
    [Required] public string LocalPath { get; init; } = string.Empty;

    /// <summary>The public address the keys are added to.</summary>
    [Required] public string BaseUrl { get; init; } = string.Empty;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (!Uri.TryCreate(BaseUrl, UriKind.Absolute, out Uri? url)
            || (url.Scheme != Uri.UriSchemeHttp && url.Scheme != Uri.UriSchemeHttps)
            || BaseUrl.Contains('?')
            || BaseUrl.Contains('#'))
        {
            yield return new ValidationResult(
                $"{nameof(BaseUrl)} must be an absolute http or https URL without a query or fragment.", [nameof(BaseUrl)]);
        }
    }
}
