namespace KidsPartyVenue.Domain.Media;

/// <summary>What an uploaded photo may be.</summary>
public static class PhotoLimits
{
    public const int MaxFileSizeInMegabytes = 10;
    public const int MaxFileSizeInBytes = MaxFileSizeInMegabytes * 1024 * 1024;
    public const int MaxMegapixels = 50;
    public const int MinLongerSide = 800;
}
