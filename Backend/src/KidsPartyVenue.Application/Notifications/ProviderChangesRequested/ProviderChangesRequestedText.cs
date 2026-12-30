using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Notifications.ProviderChangesRequested;

internal static class ProviderChangesRequestedText
{
    public static NotificationText Create(Language language, string providerName, string notes) =>
        language switch
        {
            Language.Sr => new NotificationText(
                $"Profil „{providerName}“ treba doraditi",
                [
                    $"pregledali smo profil „{providerName}“. Pre objavljivanja izmenite sledeće:"
                ],
                notes,
                [
                    "Kada to uradite, ponovo pošaljite profil na proveru."
                ]),
            Language.En => new NotificationText(
                $"Your profile “{providerName}” needs changes",
                [
                    $"We have reviewed the profile “{providerName}”. Before we can publish it, please change the following:"
                ],
                notes,
                [
                    "Once you have done that, submit the profile for review again."
                ]),
            Language.Ru => new NotificationText(
                $"Профиль «{providerName}» нужно доработать",
                [
                    $"Мы проверили профиль «{providerName}». Перед публикацией, пожалуйста, исправьте следующее:"
                ],
                notes,
                [
                    "Когда всё будет готово, снова отправьте профиль на проверку."
                ]),
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };
}
