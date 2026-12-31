using Amazon.Runtime;
using Amazon.S3;
using KidsPartyVenue.Application.Abstractions.Storage;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.Infrastructure.Storage;

public static class StorageExtensions
{
    /// <summary>A key is never reused, so browsers may keep a file for good.</summary>
    internal const string CacheControl = "public, max-age=31536000, immutable";

    internal static IServiceCollection AddFileStorage(this IServiceCollection services)
    {
        services.AddOptions<MediaOptions>()
            .BindConfiguration(MediaOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddSingleton<LocalFileStorage>();
        services.AddSingleton<R2FileStorage>();
        services.AddSingleton<CloudflareCache>();
        services.AddHttpClient(nameof(CloudflareCache), client => client.Timeout = TimeSpan.FromSeconds(10));
        services.AddSingleton<IAmazonS3>(sp =>
            CreateR2Client(sp.GetRequiredService<IOptions<MediaOptions>>().Value.R2));

        // Only the chosen one is created, so R2 needs no folder and local storage no keys
        services.AddSingleton<IFileStorage>(sp =>
            sp.GetRequiredService<IOptions<MediaOptions>>().Value.Storage == MediaStorage.R2
                ? sp.GetRequiredService<R2FileStorage>()
                : sp.GetRequiredService<LocalFileStorage>());

        return services;
    }

    internal static AmazonS3Client CreateR2Client(R2Options options, HttpClientFactory? httpClientFactory = null) => new(
        new BasicAWSCredentials(options.AccessKeyId, options.SecretAccessKey),
        new AmazonS3Config
        {
            ServiceURL = options.ServiceUrl,
            AuthenticationRegion = "auto",
            ForcePathStyle = true,
            // The SDK's own limits would let a hanging R2 hold up the outbox for minutes
            Timeout = TimeSpan.FromSeconds(10),
            MaxErrorRetry = 2,
            // R2 doesn't support every checksum the SDK adds by default
            RequestChecksumCalculation = RequestChecksumCalculation.WHEN_REQUIRED,
            ResponseChecksumValidation = ResponseChecksumValidation.WHEN_REQUIRED,
            HttpClientFactory = httpClientFactory
        });

    /// <summary>Serves the files of local storage at <c>/media</c>. With R2 the CDN serves them.</summary>
    public static IApplicationBuilder UseLocalMedia(this IApplicationBuilder app)
    {
        if (app.ApplicationServices.GetRequiredService<IOptions<MediaOptions>>().Value.Storage != MediaStorage.Local)
        {
            return app;
        }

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
                context.Context.Response.Headers.CacheControl = CacheControl;
                context.Context.Response.Headers.XContentTypeOptions = "nosniff";
            }
        });
    }
}
