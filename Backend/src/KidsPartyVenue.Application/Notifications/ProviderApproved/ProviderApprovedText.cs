using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Notifications.ProviderApproved;

internal static class ProviderApprovedText
{
    // A profile can be approved before its city opens, so the text doesn't promise that parents see it already
    public static NotificationText Create(Language language, string providerName) =>
        language switch
        {
            Language.Sr => new NotificationText(
                $"Profil „{providerName}“ je odobren",
                $"""
                Zdravo,

                pregledali smo profil „{providerName}“ i odobrili ga.

                Ako su igraonice u vašem gradu već otvorene na sajtu, roditelji ga vide odmah. Ako nisu, videće ga čim ih otvorimo.

                Slavljenik.rs
                """),
            Language.En => new NotificationText(
                $"Your profile “{providerName}” is approved",
                $"""
                Hello,

                We have reviewed the profile “{providerName}” and approved it.

                If party venues in your city are already open on the site, parents can see it now. If not, they will see it as soon as we open them.

                Slavljenik.rs
                """),
            Language.Ru => new NotificationText(
                $"Профиль «{providerName}» одобрен",
                $"""
                Здравствуйте!

                Мы проверили профиль «{providerName}» и одобрили его.

                Если площадки для детских праздников в вашем городе уже открыты на сайте, родители видят его сразу. Если нет, они увидят его, как только мы их откроем.

                Slavljenik.rs
                """),
            _ => throw new ArgumentOutOfRangeException(nameof(language), language, "Unsupported language")
        };
}
