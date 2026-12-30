using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Notifications.EmailConfirmation;

internal static class EmailConfirmationText
{
    public static NotificationText Create(Language language) =>
        language switch
        {
            Language.Sr => new NotificationText(
                "Potvrdite svoju imejl adresu",
                [
                    "hvala što ste se registrovali. Potvrdite da je ovo vaša imejl adresa, da biste mogli da pošaljete profil na proveru.",
                    $"Link važi {EmailConfirmationRules.LinkLifetimeHours} sata. Ako istekne, prijavite se i zatražite novi.",
                    "Ako se niste registrovali na našem sajtu, zanemarite ovaj imejl."
                ]),
            Language.En => new NotificationText(
                "Confirm your email address",
                [
                    "Thank you for signing up. Please confirm that this is your email address, so that you can submit your profile for review.",
                    $"The link is valid for {EmailConfirmationRules.LinkLifetimeHours} hours. If it expires, sign in and ask for a new one.",
                    "If you didn’t sign up on our site, ignore this email."
                ]),
            Language.Ru => new NotificationText(
                "Подтвердите адрес электронной почты",
                [
                    "Спасибо за регистрацию. Подтвердите, что это ваш адрес электронной почты, чтобы вы могли отправить профиль на проверку.",
                    $"Ссылка действует {EmailConfirmationRules.LinkLifetimeHours} часа. Если срок истечёт, войдите на сайт и запросите новую.",
                    "Если вы не регистрировались на нашем сайте, не обращайте внимания на это письмо."
                ]),
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };

    public static string GetLinkLabel(Language language) =>
        language switch
        {
            Language.Sr => "Potvrdite adresu",
            Language.En => "Confirm your address",
            Language.Ru => "Подтвердить адрес",
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };
}
