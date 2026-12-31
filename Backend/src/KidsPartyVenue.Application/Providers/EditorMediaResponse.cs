namespace KidsPartyVenue.Application.Providers;

/// <summary>A photo as the profile editor sees it, also while it waits for the admin and parents don't see it yet.</summary>
public sealed record EditorMediaResponse(
    Guid Id, string? Caption, int Width, int Height, string Url400, string Url800, string Url1600, bool IsPending);
