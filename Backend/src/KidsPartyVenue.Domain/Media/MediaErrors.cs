namespace KidsPartyVenue.Domain.Media;

public static class MediaErrors
{
    public static readonly Error UnsupportedFormat = Error.Validation("Media.UnsupportedFormat", "Photo must be a JPEG, PNG, WebP or HEIC file");
    public static readonly Error FileTooLarge = Error.Validation("Media.FileTooLarge", $"Photo can't be larger than {PhotoLimits.MaxFileSizeInMegabytes} MB");
    public static readonly Error TooManyPixels = Error.Validation("Media.TooManyPixels", $"Photo can't have more than {PhotoLimits.MaxMegapixels} megapixels");
    public static readonly Error TooSmall = Error.Validation("Media.TooSmall", $"The longer side of the photo must have at least {PhotoLimits.MinLongerSide} pixels");
    public static readonly Error Unreadable = Error.Validation("Media.Unreadable", "The photo is damaged or incomplete");
}
