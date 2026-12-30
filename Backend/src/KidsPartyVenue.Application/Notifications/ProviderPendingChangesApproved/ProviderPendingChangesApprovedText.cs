using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Notifications.ProviderPendingChangesApproved;

internal static class ProviderPendingChangesApprovedText
{
    // The profile can be hidden meanwhile, so the text doesn't promise that parents see the changes
    public static NotificationText Create(Language language, string providerName) =>
        language switch
        {
            Language.Sr => new NotificationText(
                $"Izmene profila „{providerName}“ su odobrene",
                [
                    $"pregledali smo izmene naziva ili opisa profila „{providerName}“ i odobrili ih.",
                    "Novi tekst je sada na vašem profilu."
                ]),
            Language.En => new NotificationText(
                $"Changes to your profile “{providerName}” are approved",
                [
                    $"We have reviewed the changes to the name or description of the profile “{providerName}” and approved them.",
                    "The new text is now on your profile."
                ]),
            Language.Ru => new NotificationText(
                $"Изменения в профиле «{providerName}» одобрены",
                [
                    $"Мы проверили изменения в названии или описании профиля «{providerName}» и одобрили их.",
                    "Новый текст уже в вашем профиле."
                ]),
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };
}
