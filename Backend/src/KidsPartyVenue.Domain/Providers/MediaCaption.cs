namespace KidsPartyVenue.Domain.Providers;

/// <summary>A photo's caption, as the owner sent it; its place in the list is the photo's new position.</summary>
public sealed record MediaCaption(Guid Id, string? Caption);
