using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Providers.RestoreProvider;

/// <summary>Lifts a hide or a block in one step, so the profile is visible again if it is published.</summary>
public sealed record RestoreProviderCommand(Guid ProviderId, uint Version) : ICommand<ProviderVersionResponse>;
