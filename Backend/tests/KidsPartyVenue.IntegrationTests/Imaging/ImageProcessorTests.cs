using System.Buffers.Binary;
using System.Text;
using AwesomeAssertions;
using ImageMagick;
using KidsPartyVenue.Application.Abstractions.Imaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Media;
using KidsPartyVenue.Infrastructure.Imaging;

namespace KidsPartyVenue.IntegrationTests.Imaging;

public sealed class ImageProcessorTests
{
    private static readonly byte[] Heic =
        File.ReadAllBytes(Path.Combine(AppContext.BaseDirectory, "Imaging", "Files", "arrow.heic"));

    private readonly MagickImageProcessor _processor = new();

    [Theory]
    [InlineData(MagickFormat.Jpeg, 2000, 1000)]
    [InlineData(MagickFormat.Png, 2000, 1000)]
    [InlineData(MagickFormat.WebP, 2000, 1000)]
    [InlineData(MagickFormat.Jpeg, 1700, 2550)]
    [InlineData(MagickFormat.Png, 1700, 2550)]
    [InlineData(MagickFormat.WebP, 1700, 2550)]
    public async Task Process_ShouldReturnAWebPForEachSize(MagickFormat format, int width, int height)
    {
        // Arrange
        byte[] photo = CreatePhoto(format, width, height);

        // Act
        IReadOnlyList<ImageVariant> variants = await ProcessAsync(photo);

        // Assert
        variants.Select(v => (v.Size, v.Width, v.Height)).Should().Equal(
            (400, 400, 400 * height / width), (800, 800, 800 * height / width), (1600, 1600, 1600 * height / width));
        ShouldMatchTheirContent(variants);
    }

    [Fact]
    public async Task Process_ShouldReturnAnUprightWebPForEachSize_WhenPhotoIsHeic()
    {
        // Act
        IReadOnlyList<ImageVariant> variants = await ProcessAsync(Heic);

        // Assert
        variants.Select(v => (v.Size, v.Width, v.Height)).Should().Equal(
            (400, 400, 533), (800, 800, 1067), (1600, 1600, 2133));
        ShouldMatchTheirContent(variants);

        foreach (ImageVariant variant in variants)
        {
            // The photo is an arrow that points up, so its widest part is in the upper half
            using var image = new MagickImage(variant.Content);
            FindWidestDarkRow(image).Should().BeInRange((int)(variant.Height * 0.38), (int)(variant.Height * 0.48));
            ShouldHaveNoMetadata(variant);
        }
    }

    [Fact]
    public async Task Process_ShouldNotEnlarge_WhenPhotoIsNarrow()
    {
        // Act
        IReadOnlyList<ImageVariant> variants = await ProcessAsync(CreatePhoto(MagickFormat.Jpeg, 600, 900));

        // Assert
        variants.Select(v => (v.Size, v.Width, v.Height)).Should().Equal(
            (400, 400, 600), (800, 600, 900), (1600, 600, 900));
    }

    [Fact]
    public async Task Process_ShouldLimitTheHeight_WhenPhotoIsVeryTall()
    {
        // Act
        IReadOnlyList<ImageVariant> variants = await ProcessAsync(CreatePhoto(MagickFormat.Jpeg, 1000, 5000));

        // Assert
        variants.Select(v => (v.Size, v.Width, v.Height)).Should().Equal(
            (400, 160, 800), (800, 320, 1600), (1600, 640, 3200));
    }

    [Theory]
    [InlineData("empty")]
    [InlineData("text")]
    [InlineData("svg")]
    [InlineData("pdf")]
    [InlineData("avif")]
    [InlineData("gif")]
    [InlineData("bmp")]
    [InlineData("tiff")]
    public async Task Process_ShouldFail_WhenFileIsNotASupportedPhoto(string type)
    {
        // Arrange
        byte[] file = type switch
        {
            "empty" => [],
            "text" => "hello"u8.ToArray(),
            "svg" => "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"900\" height=\"900\"/>"u8.ToArray(),
            "pdf" => "%PDF-1.7\n1 0 obj"u8.ToArray(),
            "avif" => "\0\0\0\u0018ftypavif\0\0\0\0mif1miaf"u8.ToArray(),
            _ => CreatePhoto(Enum.Parse<MagickFormat>(type, ignoreCase: true), 900, 900)
        };

        // Act
        Result<IReadOnlyList<ImageVariant>> result = await _processor.ProcessAsync(new MemoryStream(file));

        // Assert
        result.Error.Should().Be(MediaErrors.UnsupportedFormat);
    }

    [Fact]
    public async Task Process_ShouldAcceptTheLargestFile_AndStopReadingALargerOne()
    {
        // Arrange
        byte[] photo = CreatePhoto(MagickFormat.Jpeg, 900, 900);
        byte[] largest = new byte[PhotoLimits.MaxFileSizeInBytes];
        photo.CopyTo(largest, 0);
        var endless = new EndlessStream(photo);

        // Act
        Result<IReadOnlyList<ImageVariant>> accepted = await _processor.ProcessAsync(new MemoryStream(largest));
        Result<IReadOnlyList<ImageVariant>> tooLarge = await _processor.ProcessAsync(new MemoryStream([.. largest, 0]));
        Result<IReadOnlyList<ImageVariant>> unknownLength = await _processor.ProcessAsync(endless);

        // Assert
        accepted.IsSuccess.Should().BeTrue();
        tooLarge.Error.Should().Be(MediaErrors.FileTooLarge);
        unknownLength.Error.Should().Be(MediaErrors.FileTooLarge);
        endless.BytesRead.Should().Be(PhotoLimits.MaxFileSizeInBytes + 1);
    }

    [Theory]
    [InlineData(MagickFormat.Png, 10_000, 5_001)]
    [InlineData(MagickFormat.Png, 2_000_000_000, 2_000_000_000)]
    [InlineData(MagickFormat.Jpeg, 10_000, 5_001)]
    [InlineData(MagickFormat.Jpeg, 60_000, 60_000)]
    [InlineData(MagickFormat.WebP, 10_000, 5_001)]
    [InlineData(MagickFormat.WebP, 16_383, 16_383)]
    public async Task Process_ShouldFail_WhenHeaderClaimsTooManyPixels(MagickFormat format, int width, int height)
    {
        // Arrange
        byte[] photo = CreatePhoto(format, 900, 900);
        ChangeSize(photo, format, width, height);

        // Act
        Result<IReadOnlyList<ImageVariant>> result = await _processor.ProcessAsync(new MemoryStream(photo));

        // Assert
        result.Error.Should().Be(MediaErrors.TooManyPixels);
    }

    [Fact]
    public async Task Process_ShouldTryToRead_WhenHeaderClaimsExactlyTheLimit()
    {
        // Arrange
        byte[] photo = CreatePhoto(MagickFormat.Png, 900, 900);
        ChangeSize(photo, MagickFormat.Png, 10_000, 5_000);

        // Act
        Result<IReadOnlyList<ImageVariant>> result = await _processor.ProcessAsync(new MemoryStream(photo));

        // Assert: past the pixel limit, and then the data is missing
        result.Error.Should().Be(MediaErrors.Unreadable);
    }

    [Fact]
    public async Task Process_ShouldSucceed_WhenPhotoHas48MegapixelsAndIsOnItsSide()
    {
        // Arrange
        using var image = new MagickImage(MagickColors.Red, 8064, 6048);
        image.SetProfile(CreateExif(6));
        image.Orientation = Orientation.RightTop;

        // Act
        IReadOnlyList<ImageVariant> variants = await ProcessAsync(image.ToByteArray(MagickFormat.Jpeg));

        // Assert
        variants[^1].Should().Match<ImageVariant>(v => v.Width == 1600 && v.Height == 2133);
    }

    [Theory]
    [InlineData(799, 400, false)]
    [InlineData(800, 400, true)]
    [InlineData(400, 800, true)]
    public async Task Process_ShouldFail_WhenLongerSideIsTooShort(int width, int height, bool isAccepted)
    {
        // Act
        Result<IReadOnlyList<ImageVariant>> result =
            await _processor.ProcessAsync(new MemoryStream(CreatePhoto(MagickFormat.Jpeg, width, height)));

        // Assert
        result.Error.Should().Be(isAccepted ? Error.None : MediaErrors.TooSmall);
    }

    [Theory]
    [InlineData(MagickFormat.Jpeg)]
    [InlineData(MagickFormat.Png)]
    [InlineData(MagickFormat.WebP)]
    [InlineData(MagickFormat.Heic)]
    public async Task Process_ShouldFail_WhenFileIsCutOff(MagickFormat format)
    {
        // Arrange
        byte[] photo = format == MagickFormat.Heic ? Heic : CreatePhoto(format, 900, 900, isDetailed: true);

        foreach (double part in (double[])[0.02, 0.5, 0.95])
        {
            // Act
            Result<IReadOnlyList<ImageVariant>> result =
                await _processor.ProcessAsync(new MemoryStream(photo[..(int)(photo.Length * part)]));

            // Assert
            result.Error.Should().Be(MediaErrors.Unreadable, $"{part} of the file is there");
        }
    }

    [Theory]
    [InlineData(MagickFormat.Jpeg)]
    [InlineData(MagickFormat.Png)]
    [InlineData(MagickFormat.WebP)]
    [InlineData(MagickFormat.Heic)]
    public async Task Process_ShouldFail_WhenOnlyTheStartIsValid(MagickFormat format)
    {
        // Arrange
        byte[] photo = format == MagickFormat.Heic ? [.. Heic] : CreatePhoto(format, 900, 900, isDetailed: true);
        new Random(1).NextBytes(photo.AsSpan(40));

        // Act
        Result<IReadOnlyList<ImageVariant>> result = await _processor.ProcessAsync(new MemoryStream(photo));

        // Assert
        result.Error.Should().Be(MediaErrors.Unreadable);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    [InlineData(3)]
    [InlineData(4)]
    [InlineData(5)]
    [InlineData(6)]
    [InlineData(7)]
    [InlineData(8)]
    public async Task Process_ShouldMakeThePhotoUpright(int orientation)
    {
        // Arrange: upright it is wide, with red, green, blue and white corners, clockwise from the top left
        using var image = new MagickImage(MagickColors.White, 1000, 800);
        foreach ((IMagickColor<byte> color, int x, int y) in new[]
                 {
                     (MagickColors.Red, 0, 0), (MagickColors.Lime, 500, 0), (MagickColors.Blue, 500, 400)
                 })
        {
            using var corner = new MagickImage(color, 500, 400);
            image.Composite(corner, x, y, CompositeOperator.Over);
        }

        StoreAs(image, orientation);
        image.SetProfile(CreateExif((ushort)orientation));
        image.Orientation = (Orientation)orientation;
        byte[] photo = image.ToByteArray(MagickFormat.Jpeg);
        new MagickImageInfo(photo).Orientation.Should().Be((Orientation)orientation);

        // Act
        IReadOnlyList<ImageVariant> variants = await ProcessAsync(photo);

        // Assert
        foreach (ImageVariant variant in variants)
        {
            using var result = new MagickImage(variant.Content);
            (int right, int bottom) = (variant.Width - 20, variant.Height - 20);

            variant.Width.Should().BeGreaterThan(variant.Height);
            ShouldBeColor(result, 20, 20, 255, 0, 0);
            ShouldBeColor(result, right, 20, 0, 255, 0);
            ShouldBeColor(result, right, bottom, 0, 0, 255);
            ShouldBeColor(result, 20, bottom, 255, 255, 255);
        }
    }

    [Fact]
    public async Task Process_ShouldRemoveMetadata()
    {
        // Arrange
        using var image = new MagickImage(MagickColors.Red, 900, 900);
        ExifProfile exif = CreateExif(1);
        exif.SetValue(ExifTag.GPSLatitudeRef, "N");
        exif.SetValue(ExifTag.GPSLatitude, [new Rational(45), new Rational(15), new Rational(0)]);
        image.SetProfile(exif);
        image.SetProfile(new XmpProfile("<x:xmpmeta xmlns:x=\"adobe:ns:meta/\"/>"u8.ToArray()));
        var iptc = new IptcProfile();
        iptc.SetValue(IptcTag.City, "Novi Sad");
        image.SetProfile(iptc);
        image.SetProfile(ColorProfiles.SRGB);
        image.Comment = "comment";
        byte[] photo = image.ToByteArray(MagickFormat.Jpeg);

        using var uploaded = new MagickImage(photo);
        uploaded.ProfileNames.Should().Contain(["exif", "xmp", "iptc", "icc"]);
        uploaded.GetExifProfile()!.GetValue(ExifTag.GPSLatitude).Should().NotBeNull();

        // Act
        IReadOnlyList<ImageVariant> variants = await ProcessAsync(photo);

        // Assert
        variants.Should().AllSatisfy(ShouldHaveNoMetadata);
    }

    [Fact]
    public async Task Process_ShouldConvertDisplayP3()
    {
        // Arrange
        using var heic = new MagickImage(Heic);
        IColorProfile displayP3 = heic.GetColorProfile()!;
        displayP3.Description.Should().Be("Display P3");
        using var image = new MagickImage(new MagickColor(200, 80, 80), 900, 900);
        image.SetProfile(displayP3);

        // Act
        IReadOnlyList<ImageVariant> variants = await ProcessAsync(image.ToByteArray(MagickFormat.Png));

        // Assert
        using var result = new MagickImage(variants[0].Content);
        ShouldBeColor(result, 200, 200, 216, 69, 75);
    }

    [Theory]
    [InlineData(ColorSpace.CMYK, 255, 0, 0)]
    [InlineData(ColorSpace.Gray, 54, 54, 54)]
    public async Task Process_ShouldConvertOtherColorSpaces(ColorSpace colorSpace, int red, int green, int blue)
    {
        // Arrange
        using var image = new MagickImage(MagickColors.Red, 900, 900);
        image.ColorSpace = colorSpace;
        byte[] photo = image.ToByteArray(MagickFormat.Jpeg);
        using var uploaded = new MagickImage(photo);
        uploaded.ColorSpace.Should().Be(colorSpace);

        // Act
        IReadOnlyList<ImageVariant> variants = await ProcessAsync(photo);

        // Assert
        using var result = new MagickImage(variants[0].Content);
        ShouldBeColor(result, 200, 200, red, green, blue);
    }

    [Fact]
    public async Task Process_ShouldUseTheProfile_WhenPhotoIsCmyk()
    {
        // Arrange
        using var image = new MagickImage(MagickColors.Red, 900, 900);
        image.TransformColorSpace(ColorProfiles.SRGB, ColorProfiles.USWebCoatedSWOP);
        byte[] photo = image.ToByteArray(MagickFormat.Jpeg);
        using var uploaded = new MagickImage(photo);
        uploaded.ColorSpace.Should().Be(ColorSpace.CMYK);
        uploaded.GetColorProfile().Should().NotBeNull();

        // Act
        IReadOnlyList<ImageVariant> variants = await ProcessAsync(photo);

        // Assert: the red of a print, which can't be as strong as on a screen
        using var result = new MagickImage(variants[0].Content);
        ShouldBeColor(result, 200, 200, 237, 28, 36);
    }

    [Fact]
    public async Task Process_ShouldMakeTransparentPartsWhite()
    {
        // Arrange
        using var image = new MagickImage(MagickColors.Transparent, 900, 900);

        // Act
        IReadOnlyList<ImageVariant> variants = await ProcessAsync(image.ToByteArray(MagickFormat.Png));

        // Assert
        using var result = new MagickImage(variants[0].Content);
        result.HasAlpha.Should().BeFalse();
        ShouldBeColor(result, 200, 200, 255, 255, 255);
    }

    [Fact]
    public async Task Process_ShouldFail_WhenWebPIsAnimated()
    {
        // Arrange
        using var frames = new MagickImageCollection
        {
            new MagickImage(MagickColors.Red, 900, 900),
            new MagickImage(MagickColors.Blue, 900, 900)
        };

        // Act
        Result<IReadOnlyList<ImageVariant>> result =
            await _processor.ProcessAsync(new MemoryStream(frames.ToByteArray(MagickFormat.WebP)));

        // Assert
        result.Error.Should().Be(MediaErrors.UnsupportedFormat);
    }

    [Fact]
    public async Task Process_ShouldStopAndFreeItsSlot_WhenCancelled()
    {
        // Arrange
        using var image = new MagickImage(MagickColors.Red, 8000, 6000);
        byte[] photo = image.ToByteArray(MagickFormat.Jpeg);
        using var cancellation = new CancellationTokenSource();

        // Act
        Task processing = Task.Run(() => _processor.ProcessAsync(new MemoryStream(photo), cancellation.Token));
        SpinWait.SpinUntil(() => _processor.Slots.CurrentCount == 1, TimeSpan.FromSeconds(30)).Should().BeTrue();
        await cancellation.CancelAsync();
        Exception? error = await Record.ExceptionAsync(() => processing);

        // Assert
        error.Should().BeAssignableTo<OperationCanceledException>();
        _processor.Slots.CurrentCount.Should().Be(2);
    }

    [Fact]
    public async Task Process_ShouldWait_WhenTwoPhotosAreBeingProcessed()
    {
        // Arrange
        byte[] photo = CreatePhoto(MagickFormat.Jpeg, 900, 900);
        using var cancellation = new CancellationTokenSource();
        await _processor.Slots.WaitAsync();
        await _processor.Slots.WaitAsync();

        // Act
        Task<Result<IReadOnlyList<ImageVariant>>> waiting = _processor.ProcessAsync(new MemoryStream(photo));
        Task<Result<IReadOnlyList<ImageVariant>>> cancelled =
            _processor.ProcessAsync(new MemoryStream(photo), cancellation.Token);
        bool bothWait = !waiting.IsCompleted && !cancelled.IsCompleted;
        await cancellation.CancelAsync();
        Exception? cancelledError = await Record.ExceptionAsync(() => cancelled);
        _processor.Slots.Release(2);
        Result<IReadOnlyList<ImageVariant>> result = await waiting.WaitAsync(TimeSpan.FromSeconds(30));

        // Assert
        bothWait.Should().BeTrue();
        cancelledError.Should().BeAssignableTo<OperationCanceledException>();
        result.IsSuccess.Should().BeTrue();
        _processor.Slots.CurrentCount.Should().Be(2);
    }

    [Fact]
    public async Task Process_ShouldFreeItsSlot_WhenPhotoIsDamaged()
    {
        // Arrange
        byte[] photo = CreatePhoto(MagickFormat.Png, 900, 900);

        // Act
        await _processor.ProcessAsync(new MemoryStream(photo[..^100]));

        // Assert
        _processor.Slots.CurrentCount.Should().Be(2);
    }

    private static byte[] CreatePhoto(MagickFormat format, int width, int height, bool isDetailed = false)
    {
        using var image = new MagickImage(
            "gradient:red-blue", new MagickReadSettings { Width = (uint)width, Height = (uint)height });

        if (isDetailed)
        {
            // Noise, so that the file has enough data to cut off or damage
            image.AddNoise(NoiseType.Gaussian);
        }

        return image.ToByteArray(format);
    }

    private static ExifProfile CreateExif(ushort orientation)
    {
        var exif = new ExifProfile();
        exif.SetValue(ExifTag.Orientation, orientation);

        return exif;
    }

    /// <summary>Turns an upright image into the way a camera stores it with this EXIF orientation.</summary>
    private static void StoreAs(MagickImage image, int orientation)
    {
        switch (orientation)
        {
            case 2: image.Flop(); break;
            case 3: image.Rotate(180); break;
            case 4: image.Flip(); break;
            case 5: image.Transpose(); break;
            case 6: image.Rotate(270); break;
            case 7: image.Transverse(); break;
            case 8: image.Rotate(90); break;
        }
    }

    /// <summary>Writes another size into the header.</summary>
    private static void ChangeSize(byte[] photo, MagickFormat format, int width, int height)
    {
        switch (format)
        {
            case MagickFormat.Png:
                ChangePngSize(photo, width, height);
                break;
            case MagickFormat.Jpeg:
                // The frame header: marker, length (2 bytes), precision, height, width
                int frame = photo.AsSpan().IndexOf((ReadOnlySpan<byte>)[0xFF, 0xC0]);
                frame.Should().BePositive();
                BinaryPrimitives.WriteUInt16BigEndian(photo.AsSpan(frame + 5), (ushort)height);
                BinaryPrimitives.WriteUInt16BigEndian(photo.AsSpan(frame + 7), (ushort)width);
                break;
            default:
                Encoding.ASCII.GetString(photo, 12, 4).Should().Be("VP8 ");
                BinaryPrimitives.WriteUInt16LittleEndian(photo.AsSpan(26), (ushort)width);
                BinaryPrimitives.WriteUInt16LittleEndian(photo.AsSpan(28), (ushort)height);
                break;
        }
    }

    private static void ChangePngSize(byte[] png, int width, int height)
    {
        BinaryPrimitives.WriteInt32BigEndian(png.AsSpan(16), width);
        BinaryPrimitives.WriteInt32BigEndian(png.AsSpan(20), height);
        BinaryPrimitives.WriteUInt32BigEndian(png.AsSpan(29), ComputeCrc32(png.AsSpan(12, 17)));
    }

    private static uint ComputeCrc32(ReadOnlySpan<byte> data)
    {
        uint crc = uint.MaxValue;
        foreach (byte value in data)
        {
            crc ^= value;
            for (int bit = 0; bit < 8; bit++)
            {
                crc = (crc & 1) == 1 ? (crc >> 1) ^ 0xEDB88320 : crc >> 1;
            }
        }

        return ~crc;
    }

    private static int FindWidestDarkRow(MagickImage image)
    {
        using IPixelCollection<byte> pixels = image.GetPixels();
        byte[] red = pixels.ToByteArray("R")!;
        int imageWidth = (int)image.Width;
        (int widest, int widestRow) = (0, 0);

        for (int y = 0; y < image.Height; y++)
        {
            int[] dark = [.. Enumerable.Range(0, imageWidth).Where(x => red[y * imageWidth + x] < 80)];
            int width = dark.Length == 0 ? 0 : dark[^1] - dark[0];
            if (width > widest)
            {
                (widest, widestRow) = (width, y);
            }
        }

        return widestRow;
    }

    private static void ShouldBeColor(MagickImage image, int x, int y, int red, int green, int blue)
    {
        using IPixelCollection<byte> pixels = image.GetPixels();
        IMagickColor<byte> color = pixels.GetPixel(x, y).ToColor()!;

        ((int)color.R).Should().BeCloseTo(red, 6);
        ((int)color.G).Should().BeCloseTo(green, 6);
        ((int)color.B).Should().BeCloseTo(blue, 6);
    }

    private static void ShouldMatchTheirContent(IEnumerable<ImageVariant> variants) =>
        variants.Should().AllSatisfy(variant =>
        {
            var info = new MagickImageInfo(variant.Content);
            info.Format.Should().Be(MagickFormat.WebP);
            info.Width.Should().Be((uint)variant.Width);
            info.Height.Should().Be((uint)variant.Height);
        });

    private static void ShouldHaveNoMetadata(ImageVariant variant)
    {
        using var image = new MagickImage(variant.Content);
        image.ProfileNames.Should().BeEmpty();
        image.Comment.Should().BeNullOrEmpty();

        // The names of the metadata chunks in a WebP file
        string content = Encoding.Latin1.GetString(variant.Content);
        content.Should().NotContain("EXIF").And.NotContain("XMP ").And.NotContain("ICCP");
    }

    private async Task<IReadOnlyList<ImageVariant>> ProcessAsync(byte[] photo)
    {
        Result<IReadOnlyList<ImageVariant>> result = await _processor.ProcessAsync(new MemoryStream(photo));
        result.Error.Should().Be(Error.None);

        return result.Value;
    }

    /// <summary>A photo followed by zeros without an end, like an upload that doesn't tell its length.</summary>
    private sealed class EndlessStream(byte[] start) : Stream
    {
        public int BytesRead { get; private set; }

        public override bool CanRead => true;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }

        public override int Read(byte[] buffer, int offset, int count)
        {
            Span<byte> target = buffer.AsSpan(offset, count);
            target.Clear();
            if (BytesRead < start.Length)
            {
                start.AsSpan(BytesRead, Math.Min(count, start.Length - BytesRead)).CopyTo(target);
            }

            BytesRead += count;

            return count;
        }

        public override void Flush() { }
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    }
}
