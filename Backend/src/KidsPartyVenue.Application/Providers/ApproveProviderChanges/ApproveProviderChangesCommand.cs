using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Providers.ApproveProviderChanges;

/// <summary>Puts the name, description and photos an owner changed on a published profile live.</summary>
public sealed record ApproveProviderChangesCommand(Guid ProviderId, uint Version) : ICommand<ProviderVersionResponse>;
