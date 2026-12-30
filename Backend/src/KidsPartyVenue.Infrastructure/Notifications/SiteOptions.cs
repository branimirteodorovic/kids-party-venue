using System.ComponentModel.DataAnnotations;

namespace KidsPartyVenue.Infrastructure.Notifications;

public sealed class SiteOptions : IValidatableObject
{
    public const string SectionName = "Site";

    /// <summary>Where the public site is, for links in emails.</summary>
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
