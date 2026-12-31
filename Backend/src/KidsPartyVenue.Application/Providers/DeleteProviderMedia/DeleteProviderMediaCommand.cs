using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Providers.DeleteProviderMedia;

/// <summary>Removes a photo at once, a public one included. It can't overwrite another edit, so it takes no version.</summary>
public sealed record DeleteProviderMediaCommand(Guid ProviderId, Guid MediaId) : ICommand<ProviderVersionResponse>;
