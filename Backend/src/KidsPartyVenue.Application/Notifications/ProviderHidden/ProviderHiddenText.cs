using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Notifications.ProviderHidden;

internal static class ProviderHiddenText
{
    public static NotificationText Create(Language language, string providerName, string reason) =>
        language switch
        {
            Language.Sr => new NotificationText(
                $"Profil „{providerName}“ je sakriven",
                [
                    $"sakrili smo profil „{providerName}“, pa ga roditelji trenutno ne vide. Razlog:"
                ],
                reason,
                [
                    "Profil i dalje možete da menjate. Kada ispravite ono što smo naveli, javite nam se i ponovo ćemo ga pregledati."
                ]),
            Language.En => new NotificationText(
                $"Your profile “{providerName}” is hidden",
                [
                    $"We have hidden the profile “{providerName}”, so parents can’t see it at the moment. The reason:"
                ],
                reason,
                [
                    "You can still edit the profile. Once you have fixed this, let us know and we will check it again."
                ]),
            Language.Ru => new NotificationText(
                $"Профиль «{providerName}» скрыт",
                [
                    $"Мы скрыли профиль «{providerName}», и родители сейчас его не видят. Причина:"
                ],
                reason,
                [
                    "Вы по-прежнему можете редактировать профиль. Когда всё исправите, напишите нам, и мы проверим его снова."
                ]),
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };
}
