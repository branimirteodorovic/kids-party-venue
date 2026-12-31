using KidsPartyVenue.Application.Abstractions.Imaging;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.Infrastructure.Imaging;

internal static class ImagingExtensions
{
    internal static IServiceCollection AddImaging(this IServiceCollection services) =>
        services.AddSingleton<IImageProcessor, MagickImageProcessor>();
}
