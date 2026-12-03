using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Providers.UpdateVenueDetails;

/// <summary>Replaces a venue's details as a whole.</summary>
public sealed record UpdateVenueDetailsCommand(
    Guid ProviderId,
    int MaxChildren,
    int? MaxAdults,
    int MinAge,
    int MaxAge,
    uint Version) : ICommand<ProviderVersionResponse>;
