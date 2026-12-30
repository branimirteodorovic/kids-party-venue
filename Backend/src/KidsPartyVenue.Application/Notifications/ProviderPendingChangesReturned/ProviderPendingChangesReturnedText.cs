using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Notifications.ProviderPendingChangesReturned;

internal static class ProviderPendingChangesReturnedText
{
    public static NotificationText Create(Language language, string providerName, string comment) =>
        language switch
        {
            Language.Sr => new NotificationText(
                $"Izmene profila „{providerName}“ treba ispraviti",
                [
                    $"pregledali smo izmene naziva ili opisa profila „{providerName}“, ali još ne možemo da ih objavimo. Razlog:"
                ],
                comment,
                [
                    "Dok ih ne ispravite, na profilu ostaje dosadašnji tekst. Kada sačuvate ispravke, ponovo ćemo ih pregledati."
                ]),
            Language.En => new NotificationText(
                $"Changes to your profile “{providerName}” need corrections",
                [
                    $"We have reviewed the changes to the name or description of the profile “{providerName}”, but we can’t publish them yet. The reason:"
                ],
                comment,
                [
                    "Until you correct them, the profile keeps its current text. Once you save the corrections, we will review them again."
                ]),
            Language.Ru => new NotificationText(
                $"Изменения в профиле «{providerName}» нужно исправить",
                [
                    $"Мы проверили изменения в названии или описании профиля «{providerName}», но пока не можем их опубликовать. Причина:"
                ],
                comment,
                [
                    "Пока вы их не исправите, в профиле остаётся прежний текст. Когда вы сохраните исправления, мы проверим их снова."
                ]),
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };
}
