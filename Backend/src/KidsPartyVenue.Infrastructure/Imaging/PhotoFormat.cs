using System.Buffers.Binary;
using ImageMagick;

namespace KidsPartyVenue.Infrastructure.Imaging;

/// <summary>Recognizes a photo by its first bytes, so an upload can't choose which decoder reads it.</summary>
internal static class PhotoFormat
{
    private const int BoxHeaderLength = 8;

    internal static MagickFormat? Detect(ReadOnlySpan<byte> file)
    {
        if (file.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF]))
        {
            return MagickFormat.Jpeg;
        }

        if (file.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))
        {
            return MagickFormat.Png;
        }

        if (file.Length >= 12 && file.StartsWith("RIFF"u8) && file[8..12].SequenceEqual("WEBP"u8))
        {
            // The decoder reads every frame, even when asked for one: a small file could hold thousands
            return IsAnimated(file) ? null : MagickFormat.WebP;
        }

        return IsHeic(file) ? MagickFormat.Heic : null;
    }

    /// <summary>
    /// The size from the header of a PNG file, or null when the header is damaged. The library would go through the
    /// image data to find it, with a buffer for the claimed width: gigabytes for a small forged file.
    /// </summary>
    internal static (uint Width, uint Height)? ReadPngSize(ReadOnlySpan<byte> file)
    {
        // After the signature (8 bytes): chunk length, "IHDR", width, height
        if (file.Length < 24 || !file[12..16].SequenceEqual("IHDR"u8))
        {
            return null;
        }

        return (BinaryPrimitives.ReadUInt32BigEndian(file[16..]), BinaryPrimitives.ReadUInt32BigEndian(file[20..]));
    }

    /// <summary>
    /// Whether the image data of a HEIC file goes past the end of the file. The decoder doesn't report it and leaves
    /// the missing part of the picture empty.
    /// </summary>
    internal static bool IsHeicCutOff(ReadOnlySpan<byte> file)
    {
        // The file is a list of boxes: size (4 bytes), type (4 bytes), content
        while (file.Length >= BoxHeaderLength)
        {
            ulong size = BinaryPrimitives.ReadUInt32BigEndian(file);
            bool isImageData = file[4..8].SequenceEqual("mdat"u8);

            if (size == 1 && file.Length >= 16)
            {
                // A large box has its size after the type
                size = BinaryPrimitives.ReadUInt64BigEndian(file[8..]);
            }

            if (size > (ulong)file.Length)
            {
                return isImageData;
            }

            // Zero means until the end of the file; other sizes below the header are invalid, left to the decoder
            if (size < BoxHeaderLength)
            {
                return false;
            }

            file = file[(int)size..];
        }

        return false;
    }

    private static bool IsAnimated(ReadOnlySpan<byte> webP) =>
        // Only the extended format can be animated: "VP8X", chunk length, flags
        webP.Length > 20 && webP[12..16].SequenceEqual("VP8X"u8) && (webP[20] & 0b10) != 0;

    private static bool IsHeic(ReadOnlySpan<byte> file)
    {
        // The first box lists the brands: size, "ftyp", main brand, version, compatible brands
        if (file.Length < 16 || !file[4..8].SequenceEqual("ftyp"u8))
        {
            return false;
        }

        ReadOnlySpan<byte> mainBrand = file[8..12];
        if (IsHeicBrand(mainBrand))
        {
            return true;
        }

        // A general HEIF file, which can also hold AVIF
        if (!mainBrand.SequenceEqual("mif1"u8))
        {
            return false;
        }

        int end = (int)Math.Min(BinaryPrimitives.ReadUInt32BigEndian(file), (uint)file.Length);
        for (int i = 16; i + 4 <= end; i += 4)
        {
            if (IsHeicBrand(file.Slice(i, 4)))
            {
                return true;
            }
        }

        return false;
    }

    private static bool IsHeicBrand(ReadOnlySpan<byte> brand) =>
        brand.SequenceEqual("heic"u8) || brand.SequenceEqual("heix"u8);
}
