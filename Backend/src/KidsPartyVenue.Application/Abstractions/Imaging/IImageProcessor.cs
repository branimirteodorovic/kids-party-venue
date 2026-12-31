using KidsPartyVenue.Domain;

namespace KidsPartyVenue.Application.Abstractions.Imaging;

public interface IImageProcessor
{
    /// <summary>
    /// Turns an uploaded photo into WebP images without metadata, one for each of <see cref="ImageVariant.Sizes"/>, in
    /// that order. A photo that can't be used returns one of the <c>MediaErrors</c>.
    /// </summary>
    Task<Result<IReadOnlyList<ImageVariant>>> ProcessAsync(Stream photo, CancellationToken cancellationToken = default);
}
