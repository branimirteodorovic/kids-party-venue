using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Providers.ReturnProviderChanges;

/// <summary>Sends the name, description and photos waiting for the admin back to the owner with a comment.</summary>
public sealed record ReturnProviderChangesCommand(Guid ProviderId, string Comment, uint Version) : ICommand<ProviderVersionResponse>;
