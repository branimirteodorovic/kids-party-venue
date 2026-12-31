using System.Text;
using AwesomeAssertions;
using ImageMagick;
using KidsPartyVenue.Infrastructure.Imaging;

namespace KidsPartyVenue.IntegrationTests.Imaging;

public sealed class PhotoFormatTests
{
    [Theory]
    [InlineData("heic", "mif1heic", true)]
    [InlineData("heix", "mif1", true)]
    [InlineData("mif1", "miafheic", true)]
    [InlineData("mif1", "avifmiaf", false)]
    [InlineData("avif", "mif1heic", false)]
    [InlineData("isom", "mp42", false)]
    public void Detect_ShouldRecognizeHeic_ByItsBrands(string mainBrand, string compatibleBrands, bool isHeic)
    {
        // Arrange
        byte[] file = Box("ftyp", Encoding.ASCII.GetBytes($"{mainBrand}\0\0\0\0{compatibleBrands}"));

        // Act
        MagickFormat? format = PhotoFormat.Detect(file);

        // Assert
        format.Should().Be(isHeic ? MagickFormat.Heic : null);
    }

    [Fact]
    public void Detect_ShouldIgnoreBrands_OutsideTheFirstBox()
    {
        // Arrange
        byte[] file = [.. Box("ftyp", "mif1\0\0\0\0miaf"u8.ToArray()), .. "heic"u8];

        // Act & Assert
        PhotoFormat.Detect(file).Should().BeNull();
    }

    [Fact]
    public void ReadPngSize_ShouldReadTheHeader()
    {
        // Arrange
        byte[] header =
        [
            0x89, .. "PNG\r\n"u8, 0x1A, 0x0A, 0, 0, 0, 13, .. "IHDR"u8, 0xFF, 0xFF, 0xFF, 0xFF, 0, 0, 1, 2
        ];
        byte[] otherChunk = [.. header];
        otherChunk[12] = (byte)'X';

        // Act & Assert
        PhotoFormat.ReadPngSize(header).Should().Be((uint.MaxValue, 258u));
        PhotoFormat.ReadPngSize(header.AsSpan(0, 23)).Should().BeNull();
        PhotoFormat.ReadPngSize(otherChunk).Should().BeNull();
    }

    [Fact]
    public void IsHeicCutOff_ShouldFollowTheBoxes()
    {
        // Arrange
        byte[] start = Box("ftyp", "heic\0\0\0\0"u8.ToArray());
        byte[] data = Box("mdat", new byte[100]);
        byte[] largeData = [0, 0, 0, 1, .. "mdat"u8, 0, 0, 0, 0, 0, 0, 0, 20, 1, 2, 3, 4];
        byte[] hugeData = [0, 0, 0, 1, .. "mdat"u8, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 1];
        byte[] openData = [0, 0, 0, 0, .. "mdat"u8, 1, 2, 3];
        byte[] invalidSize = [0, 0, 0, 3, .. "free"u8, 1, 2, 3];

        // Act & Assert
        PhotoFormat.IsHeicCutOff([.. start, .. data]).Should().BeFalse();
        PhotoFormat.IsHeicCutOff([.. start, .. data[..^1]]).Should().BeTrue();
        PhotoFormat.IsHeicCutOff([.. start, .. data, 1, 2, 3]).Should().BeFalse();
        PhotoFormat.IsHeicCutOff([.. start, .. largeData]).Should().BeFalse();
        PhotoFormat.IsHeicCutOff([.. start, .. largeData[..^1]]).Should().BeTrue();
        PhotoFormat.IsHeicCutOff([.. start, .. hugeData]).Should().BeTrue();
        PhotoFormat.IsHeicCutOff([.. start, .. openData]).Should().BeFalse();
        PhotoFormat.IsHeicCutOff([.. start, .. invalidSize]).Should().BeFalse();
    }

    private static byte[] Box(string type, byte[] content) =>
        [0, 0, 0, (byte)(content.Length + 8), .. Encoding.ASCII.GetBytes(type), .. content];
}
