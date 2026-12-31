using ImageMagick;
using KidsPartyVenue.Application.Abstractions.Imaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Media;

namespace KidsPartyVenue.Infrastructure.Imaging;

/// <summary>A singleton: a decoded photo takes a few hundred MB, so only a few are processed at once.</summary>
internal sealed class MagickImageProcessor : IImageProcessor
{
    private const int MaxConcurrentPhotos = 2;
    private const uint WebPQuality = 80;

    static MagickImageProcessor()
    {
        // For the whole process. A second guard behind the pixel limit: more than this fails instead of using the disk
        ResourceLimits.Memory = 1024UL * 1024 * 1024;
        ResourceLimits.Disk = 0;
    }

    internal SemaphoreSlim Slots { get; } = new(MaxConcurrentPhotos, MaxConcurrentPhotos);

    public async Task<Result<IReadOnlyList<ImageVariant>>> ProcessAsync(
        Stream photo,
        CancellationToken cancellationToken = default)
    {
        // One byte more than allowed shows that the file is too large, without reading the rest
        byte[] buffer = new byte[PhotoLimits.MaxFileSizeInBytes + 1];
        int length = await photo.ReadAtLeastAsync(buffer, buffer.Length, throwOnEndOfStream: false, cancellationToken);

        if (length > PhotoLimits.MaxFileSizeInBytes)
        {
            return Result.Failure<IReadOnlyList<ImageVariant>>(MediaErrors.FileTooLarge);
        }

        // Lets go of the large buffer while the photo waits for its turn
        byte[] file = buffer[..length];
        buffer = [];

        if (PhotoFormat.Detect(file) is not { } format)
        {
            return Result.Failure<IReadOnlyList<ImageVariant>>(MediaErrors.UnsupportedFormat);
        }

        if (format == MagickFormat.Heic && PhotoFormat.IsHeicCutOff(file))
        {
            return Result.Failure<IReadOnlyList<ImageVariant>>(MediaErrors.Unreadable);
        }

        await Slots.WaitAsync(cancellationToken);

        try
        {
            return Process(file, format, cancellationToken);
        }
        catch (MagickErrorException exception) when (!IsFault(exception))
        {
            return Result.Failure<IReadOnlyList<ImageVariant>>(MediaErrors.Unreadable);
        }
        finally
        {
            Slots.Release();
        }
    }

    private static Result<IReadOnlyList<ImageVariant>> Process(
        byte[] file,
        MagickFormat format,
        CancellationToken cancellationToken)
    {
        // Only the main image of a HEIC file with several
        var settings = new MagickReadSettings { Format = format, FrameIndex = 0, FrameCount = 1 };

        if (ReadSize(file, settings) is not { } claimed)
        {
            return Result.Failure<IReadOnlyList<ImageVariant>>(MediaErrors.Unreadable);
        }

        if ((ulong)claimed.Width * claimed.Height > PhotoLimits.MaxMegapixels * 1_000_000UL)
        {
            return Result.Failure<IReadOnlyList<ImageVariant>>(MediaErrors.TooManyPixels);
        }

        if (Math.Max(claimed.Width, claimed.Height) < PhotoLimits.MinLongerSide)
        {
            return Result.Failure<IReadOnlyList<ImageVariant>>(MediaErrors.TooSmall);
        }

        cancellationToken.ThrowIfCancellationRequested();

        bool isCutOff = false;
        using var image = new MagickImage();
        image.Warning += (_, args) => isCutOff |= IsCutOffWarning(args.Exception);
        image.Read(file, settings);

        if (isCutOff)
        {
            return Result.Failure<IReadOnlyList<ImageVariant>>(MediaErrors.Unreadable);
        }

        bool isOnItsSide = image.Orientation
            is Orientation.LeftTop or Orientation.RightTop or Orientation.RightBottom or Orientation.LeftBottom;
        (uint width, uint height) = isOnItsSide ? (image.Height, image.Width) : (image.Width, image.Height);

        var variants = new List<ImageVariant>();

        // The largest first, so the full photo is resized only once
        foreach (int size in ImageVariant.Sizes.OrderDescending())
        {
            cancellationToken.ThrowIfCancellationRequested();

            (uint variantWidth, uint variantHeight) = Fit(width, height, size);

            if (variants.Count == 0)
            {
                // Turned and converted after the first resize, when that takes little time and memory
                Resize(image, isOnItsSide ? (variantHeight, variantWidth) : (variantWidth, variantHeight));
                Normalize(image);
            }
            else
            {
                Resize(image, (variantWidth, variantHeight));
            }

            variants.Insert(0, new ImageVariant(
                size, (int)image.Width, (int)image.Height, image.ToByteArray(MagickFormat.WebP)));
        }

        return variants;
    }

    /// <summary>Reads only the header, because the pixels of a forged file could take any amount of memory.</summary>
    private static (uint Width, uint Height)? ReadSize(byte[] file, MagickReadSettings settings)
    {
        if (settings.Format == MagickFormat.Png)
        {
            return PhotoFormat.ReadPngSize(file);
        }

        var info = new MagickImageInfo(file, settings);

        return (info.Width, info.Height);
    }

    /// <summary>At most as wide as the size and at most twice as high, but never larger than the photo.</summary>
    private static (uint Width, uint Height) Fit(uint width, uint height, int size)
    {
        double scale = Math.Min(1, Math.Min((double)size / width, 2.0 * size / height));

        return (Scale(width), Scale(height));

        uint Scale(uint side) => (uint)Math.Max(1, Math.Round(side * scale));
    }

    private static void Resize(MagickImage image, (uint Width, uint Height) size)
    {
        if (image.Width != size.Width || image.Height != size.Height)
        {
            image.Resize(new MagickGeometry(size.Width, size.Height) { IgnoreAspectRatio = true });
        }
    }

    /// <summary>Makes the image upright, sRGB and without transparency, then removes everything but the pixels.</summary>
    private static void Normalize(MagickImage image)
    {
        image.AutoOrient();

        // Uses the photo's own profile. Without one the colors are converted by the general formula
        image.TransformColorSpace(ColorProfiles.SRGB);
        image.ColorSpace = ColorSpace.sRGB;

        image.BackgroundColor = MagickColors.White;
        image.Alpha(AlphaAction.Remove);

        image.Strip();
        image.Quality = WebPQuality;
    }

    /// <summary>
    /// A cut-off JPEG is only a warning, and its missing part gray. Other warnings are common in photos that look fine.
    /// </summary>
    private static bool IsCutOffWarning(MagickException? exception) =>
        exception is not null
        && (exception.Message.Contains("premature end", StringComparison.OrdinalIgnoreCase)
            || exception.RelatedExceptions.Any(IsCutOffWarning));

    /// <summary>Errors that are ours, not the photo's.</summary>
    private static bool IsFault(MagickErrorException exception) => exception
        is MagickResourceLimitErrorException
        or MagickCacheErrorException
        or MagickMissingDelegateErrorException
        or MagickPolicyErrorException;
}
