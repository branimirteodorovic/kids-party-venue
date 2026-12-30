using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Notifications.PasswordReset;

internal static class PasswordResetText
{
    public static NotificationText Create(Language language) =>
        language switch
        {
            Language.Sr => new NotificationText(
                "Postavite novu lozinku",
                [
                    "stigao nam je zahtev za novu lozinku za vaš nalog. Postavite je preko linka ispod.",
                    $"Link važi {AccountEmailRules.LinkLifetimeHours} sata i možete ga iskoristiti samo jednom.",
                    "Ako niste tražili novu lozinku, zanemarite ovaj imejl. Vaša lozinka ostaje ista."
                ]),
            Language.En => new NotificationText(
                "Set a new password",
                [
                    "We received a request for a new password for your account. Set it through the link below.",
                    $"The link is valid for {AccountEmailRules.LinkLifetimeHours} hours and works only once.",
                    "If you didn’t ask for a new password, ignore this email. Your password stays the same."
                ]),
            Language.Ru => new NotificationText(
                "Задайте новый пароль",
                [
                    "Мы получили запрос на новый пароль для вашей учётной записи. Задайте его по ссылке ниже.",
                    $"Ссылка действует {AccountEmailRules.LinkLifetimeHours} часа, и использовать её можно только один раз.",
                    "Если вы не запрашивали новый пароль, не обращайте внимания на это письмо. Ваш пароль останется прежним."
                ]),
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };

    public static string GetLinkLabel(Language language) =>
        language switch
        {
            Language.Sr => "Postavite lozinku",
            Language.En => "Set your password",
            Language.Ru => "Задать пароль",
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };
}
