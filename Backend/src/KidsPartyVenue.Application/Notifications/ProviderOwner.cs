using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Notifications;

/// <summary>An owner to notify about a provider.</summary>
public sealed record ProviderOwner(Guid UserId, string Email, bool EmailConfirmed, Language Language, string ProviderName);
