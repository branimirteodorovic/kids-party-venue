using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Domain.Localization;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.Infrastructure.Notifications;

internal sealed class SiteInfo(IOptions<SiteOptions> siteOptions, IOptions<EmailOptions> emailOptions) : ISiteInfo
{
    private readonly string _baseUrl = siteOptions.Value.BaseUrl.Trim().TrimEnd('/');

    public string SupportAddress { get; } = emailOptions.Value.SupportAddress;

    public string GetPanelProfileUrl(Language language) => $"{GetHomeUrl(language)}/panel/profil";

    public string GetEmailConfirmationUrl(Language language, Guid userId, string token) =>
        $"{GetHomeUrl(language)}/potvrda-imejla?userId={userId}&token={Uri.EscapeDataString(token)}";

    public string GetPasswordResetUrl(Language language, Guid userId, string token) =>
        $"{GetHomeUrl(language)}/nova-lozinka?userId={userId}&token={Uri.EscapeDataString(token)}";

    public string GetInvitationUrl(Language language, string token) =>
        $"{GetHomeUrl(language)}/preuzmi-profil?token={Uri.EscapeDataString(token)}";

    // The site serves its default language without a prefix
    private string GetHomeUrl(Language language) =>
        language == LanguageCodes.Default ? _baseUrl : $"{_baseUrl}/{language.ToCode()}";
}
