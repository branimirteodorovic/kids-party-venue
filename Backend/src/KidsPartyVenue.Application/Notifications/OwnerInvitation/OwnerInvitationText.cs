using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Notifications.OwnerInvitation;

internal static class OwnerInvitationText
{
    public static NotificationText Create(Language language, string providerName) =>
        language switch
        {
            Language.Sr => new NotificationText(
                $"Preuzmite profil „{providerName}“",
                [
                    $"napravili smo profil „{providerName}“ na sajtu na kom roditelji traže mesto za dečji rođendan. Pogledajte ga i preuzmite, besplatno je.",
                    $"Link važi {ProviderInvitation.ValidDays} dana.",
                    "Ako ovo nije vaš profil ili ga ne želite, odgovorite na ovaj imejl i javite nam."
                ]),
            Language.En => new NotificationText(
                $"Take over the profile “{providerName}”",
                [
                    $"We have created the profile “{providerName}” on our site, where parents look for a place for a child’s birthday party. Take a look and take it over, it’s free.",
                    $"The link is valid for {ProviderInvitation.ValidDays} days.",
                    "If this isn’t your profile or you don’t want it, reply to this email and let us know."
                ]),
            Language.Ru => new NotificationText(
                $"Профиль «{providerName}» ждёт вас",
                [
                    $"Мы создали профиль «{providerName}» на нашем сайте, где родители ищут место для детского дня рождения. Посмотрите его и начните им управлять, это бесплатно.",
                    $"Ссылка действует {ProviderInvitation.ValidDays} дней.",
                    "Если это не ваш профиль или он вам не нужен, ответьте на это письмо и сообщите нам."
                ]),
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };

    public static string GetLinkLabel(Language language) =>
        language switch
        {
            Language.Sr => "Pogledajte profil",
            Language.En => "View the profile",
            Language.Ru => "Посмотреть профиль",
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };
}
