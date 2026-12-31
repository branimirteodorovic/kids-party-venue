using KidsPartyVenue.Application.Abstractions.Storage;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;

namespace KidsPartyVenue.Infrastructure.Storage;

public static class StorageExtensions
{
    internal static IServiceCollection AddFileStorage(this IServiceCollection services)
    {
        services.AddOptions<MediaOptions>()
            .BindConfiguration(MediaOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddSingleton<LocalFileStorage>();
        services.AddSingleton<IFileStorage>(sp => sp.GetRequiredService<LocalFileStorage>());

        return services;
    }

    /// <summary>Serves the stored files at <c>/media</c>. A key is never reused, so browsers may keep a file for good.</summary>
    public static IApplicationBuilder UseLocalMedia(this IApplicationBuilder app)
    {
        LocalFileStorage storage = app.ApplicationServices.GetRequiredService<LocalFileStorage>();

        return app.UseStaticFiles(new StaticFileOptions
        {
            RequestPath = "/media",
            FileProvider = new PhysicalFileProvider(storage.RootPath),
            // Any other type is answered with 404
            ContentTypeProvider = new FileExtensionContentTypeProvider(
                new Dictionary<string, string>(StorageKey.ContentTypes)),
            OnPrepareResponse = context =>
            {
                context.Context.Response.Headers.CacheControl = "public, max-age=31536000, immutable";
                context.Context.Response.Headers.XContentTypeOptions = "nosniff";
            }
        });
    }
}
