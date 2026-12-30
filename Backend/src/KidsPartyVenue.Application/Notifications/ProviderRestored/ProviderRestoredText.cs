using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Notifications.ProviderRestored;

internal static class ProviderRestoredText
{
    // Only a published profile can be hidden, but any profile can be blocked, so after a block it may never have been public
    public static NotificationText Create(Language language, string providerName, bool wasBlocked) =>
        (language, wasBlocked) switch
        {
            (Language.Sr, true) => new NotificationText(
                $"Profil „{providerName}“ više nije blokiran",
                [
                    $"profil „{providerName}“ više nije blokiran.",
                    "Ako je već bio objavljen, roditelji ga ponovo vide, pod uslovom da su igraonice u vašem gradu otvorene na sajtu. Ako još nije objavljen, sada može da prođe proveru."
                ]),
            (Language.Sr, false) => new NotificationText(
                $"Profil „{providerName}“ više nije sakriven",
                [
                    $"profil „{providerName}“ više nije sakriven.",
                    "Roditelji ga ponovo vide, pod uslovom da su igraonice u vašem gradu otvorene na sajtu."
                ]),
            (Language.En, true) => new NotificationText(
                $"Your profile “{providerName}” is no longer blocked",
                [
                    $"The profile “{providerName}” is no longer blocked.",
                    "If it was already published, parents can see it again, provided that party venues in your city are open on the site. If it hasn’t been published yet, it can now go through our review."
                ]),
            (Language.En, false) => new NotificationText(
                $"Your profile “{providerName}” is no longer hidden",
                [
                    $"The profile “{providerName}” is no longer hidden.",
                    "Parents can see it again, provided that party venues in your city are open on the site."
                ]),
            (Language.Ru, true) => new NotificationText(
                $"Профиль «{providerName}» больше не заблокирован",
                [
                    $"Профиль «{providerName}» больше не заблокирован.",
                    "Если он уже был опубликован, родители снова его видят, при условии что площадки для детских праздников в вашем городе открыты на сайте. Если он ещё не опубликован, теперь он может пройти проверку."
                ]),
            (Language.Ru, false) => new NotificationText(
                $"Профиль «{providerName}» больше не скрыт",
                [
                    $"Профиль «{providerName}» больше не скрыт.",
                    "Родители снова его видят, при условии что площадки для детских праздников в вашем городе открыты на сайте."
                ]),
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };
}
