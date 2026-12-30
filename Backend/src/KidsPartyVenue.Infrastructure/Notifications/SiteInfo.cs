using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Domain.Localization;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.Infrastructure.Notifications;

internal sealed class SiteInfo(IOptions<SiteOptions> siteOptions, IOptions<EmailOptions> emailOptions) : ISiteInfo
{
    private readonly string _baseUrl = siteOptions.Value.BaseUrl.Trim().TrimEnd('/');

    public string SupportAddress { get; } = emailOptions.Value.SupportAddress;

    public string GetPanelProfileUrl(Language language)
    {
        // The site serves its default language without a prefix
        string prefix = language == LanguageCodes.Default ? string.Empty : $"/{language.ToCode()}";

        return $"{_baseUrl}{prefix}/panel/profil";
    }
}
