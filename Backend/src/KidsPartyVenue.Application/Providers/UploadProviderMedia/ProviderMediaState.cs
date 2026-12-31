using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.UploadProviderMedia;

/// <summary>What decides whether a provider takes another photo.</summary>
public sealed record ProviderMediaState(ProviderStatus Status, int MediaCount);
