using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Providers.BlockProvider;

/// <summary>Hides a profile in any status and stops it from being submitted for review.</summary>
public sealed record BlockProviderCommand(Guid ProviderId, string Reason, uint Version) : ICommand<ProviderVersionResponse>;
