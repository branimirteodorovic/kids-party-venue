using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.UpdateProviderHighlights;

/// <summary>Replaces the profile's highlights as a whole, in the order given.</summary>
public sealed record UpdateProviderHighlightsCommand(
    Guid ProviderId,
    IReadOnlyList<HighlightText> Highlights,
    uint Version) : ICommand<ProviderVersionResponse>;
