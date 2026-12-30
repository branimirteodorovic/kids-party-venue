using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Notifications.ProviderBlocked;

internal static class ProviderBlockedText
{
    public static NotificationText Create(Language language, string providerName, string reason) =>
        language switch
        {
            Language.Sr => new NotificationText(
                $"Profil „{providerName}“ je blokiran",
                [
                    $"blokirali smo profil „{providerName}“. Roditelji ga ne vide i ne možete da ga pošaljete na proveru. Razlog:"
                ],
                reason,
                [
                    "Ako mislite da je reč o grešci, javite nam se."
                ]),
            Language.En => new NotificationText(
                $"Your profile “{providerName}” is blocked",
                [
                    $"We have blocked the profile “{providerName}”. Parents can’t see it, and you can’t submit it for review. The reason:"
                ],
                reason,
                [
                    "If you think this is a mistake, let us know."
                ]),
            Language.Ru => new NotificationText(
                $"Профиль «{providerName}» заблокирован",
                [
                    $"Мы заблокировали профиль «{providerName}». Родители его не видят, и вы не можете отправить его на проверку. Причина:"
                ],
                reason,
                [
                    "Если вы считаете, что это ошибка, напишите нам."
                ]),
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };
}
