using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Providers.HideProvider;

/// <summary>Takes a published profile off the public site, keeping its review status.</summary>
public sealed record HideProviderCommand(Guid ProviderId, string Reason, uint Version) : ICommand<ProviderVersionResponse>;
