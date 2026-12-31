namespace KidsPartyVenue.Application.Providers;

/// <summary>A photo with its three WebP files. The width and height are those of the largest one.</summary>
public sealed record MediaResponse(
    Guid Id, string? Caption, int Width, int Height, string Url400, string Url800, string Url1600);
