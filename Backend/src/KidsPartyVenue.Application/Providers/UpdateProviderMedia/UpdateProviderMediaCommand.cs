using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.UpdateProviderMedia;

/// <summary>Sets the order and the captions of the provider's photos, each of them sent once.</summary>
public sealed record UpdateProviderMediaCommand(
    Guid ProviderId,
    IReadOnlyList<MediaCaption> Media,
    uint Version) : ICommand<ProviderVersionResponse>;
