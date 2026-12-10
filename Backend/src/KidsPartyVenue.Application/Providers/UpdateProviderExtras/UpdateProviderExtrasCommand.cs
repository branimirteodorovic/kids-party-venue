using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.UpdateProviderExtras;

/// <summary>Replaces the provider's extras as a whole, in the order given.</summary>
public sealed record UpdateProviderExtrasCommand(
    Guid ProviderId,
    IReadOnlyList<ExtraText> Extras,
    uint Version) : ICommand<ProviderVersionResponse>;
