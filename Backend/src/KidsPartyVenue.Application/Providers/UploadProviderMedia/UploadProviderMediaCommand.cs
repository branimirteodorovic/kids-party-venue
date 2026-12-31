using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Providers.UploadProviderMedia;

/// <summary>Adds one photo at the end of the provider's photos. Several can be uploaded at the same time, so it takes no version.</summary>
public sealed record UploadProviderMediaCommand(Guid ProviderId, Stream Photo) : ICommand<UploadProviderMediaResponse>;
