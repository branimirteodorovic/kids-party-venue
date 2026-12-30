using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Notifications.EmailConfirmation;

internal interface IEmailConfirmationNotifier
{
    /// <summary>
    /// Adds an email with a new confirmation link; the caller saves it. Fails when there is no such user or the address is
    /// already confirmed.
    /// </summary>
    Task<Result> AddAsync(Guid userId, Language language, CancellationToken cancellationToken);
}
