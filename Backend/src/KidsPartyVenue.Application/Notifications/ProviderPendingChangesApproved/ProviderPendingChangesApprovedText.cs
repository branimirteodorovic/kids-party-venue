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
                    $"pregledali smo izmene naziva, opisa ili fotografija profila „{providerName}“ i odobrili ih.",
                    "Izmene su sada na vašem profilu."
                ]),
            Language.En => new NotificationText(
                $"Changes to your profile “{providerName}” are approved",
                [
                    $"We have reviewed the changes to the name, description or photos of the profile “{providerName}” and approved them.",
                    "The changes are now on your profile."
                ]),
            Language.Ru => new NotificationText(
                $"Изменения в профиле «{providerName}» одобрены",
                [
                    $"Мы проверили изменения в названии, описании или фотографиях профиля «{providerName}» и одобрили их.",
                    "Изменения уже в вашем профиле."
                ]),
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };
}
