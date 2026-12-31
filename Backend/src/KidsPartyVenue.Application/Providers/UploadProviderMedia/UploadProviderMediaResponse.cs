namespace KidsPartyVenue.Application.Providers.UploadProviderMedia;

/// <param name="Version">The provider's new row version, which the editor sends with its next change.</param>
public sealed record UploadProviderMediaResponse(EditorMediaResponse Media, uint Version);
