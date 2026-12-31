using System.ComponentModel.DataAnnotations;

namespace KidsPartyVenue.Infrastructure.Storage;

public sealed class MediaOptions : IValidatableObject
{
    public const string SectionName = "Media";

    /// <summary>Has no default, so a server can't keep photos on its own disk unnoticed.</summary>
    [Required, EnumDataType(typeof(MediaStorage))] public MediaStorage? Storage { get; init; }

    /// <summary>The folder with the files, for local storage. A relative path starts at the API's content root.</summary>
    public string LocalPath { get; init; } = string.Empty;

    /// <summary>The public address the keys are added to.</summary>
    [Required] public string BaseUrl { get; init; } = string.Empty;

    public R2Options R2 { get; init; } = new();

    internal string GetUrl(string key)
    {
        StorageKey.ThrowIfInvalid(key);

        return $"{BaseUrl.Trim().TrimEnd('/')}/{key}";
    }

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

        if (Storage == MediaStorage.Local && string.IsNullOrWhiteSpace(LocalPath))
        {
            yield return new ValidationResult($"{nameof(LocalPath)} is required with local storage.", [nameof(LocalPath)]);
        }

        if (Storage != MediaStorage.R2)
        {
            yield break;
        }

        if (url is not null && url.Scheme != Uri.UriSchemeHttps)
        {
            yield return new ValidationResult($"{nameof(BaseUrl)} must be an https URL with R2.", [nameof(BaseUrl)]);
        }

        // Nested options aren't validated on their own
        List<ValidationResult> results = [];
        Validator.TryValidateObject(R2, new ValidationContext(R2), results, validateAllProperties: true);
        foreach (ValidationResult result in results)
        {
            yield return new ValidationResult(
                $"{nameof(R2)}: {result.ErrorMessage}", result.MemberNames.Select(name => $"{nameof(R2)}.{name}"));
        }
    }
}
