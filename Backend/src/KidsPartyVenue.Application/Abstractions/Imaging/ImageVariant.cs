namespace KidsPartyVenue.Application.Abstractions.Imaging;

/// <summary>
/// One WebP version of a photo. <paramref name="Size"/> is its name, one of <see cref="Sizes"/>; the image itself is
/// narrower when the photo was.
/// </summary>
public sealed record ImageVariant(int Size, int Width, int Height, byte[] Content)
{
    public static readonly IReadOnlyList<int> Sizes = [400, 800, 1600];
}
