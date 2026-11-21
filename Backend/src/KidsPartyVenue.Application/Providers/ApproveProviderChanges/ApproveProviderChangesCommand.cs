using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Providers.ApproveProviderChanges;

/// <summary>The admin has checked a published profile's live changes (a rename), which clears its moderation flag.</summary>
public sealed record ApproveProviderChangesCommand(Guid ProviderId, uint Version) : ICommand<ProviderVersionResponse>;
