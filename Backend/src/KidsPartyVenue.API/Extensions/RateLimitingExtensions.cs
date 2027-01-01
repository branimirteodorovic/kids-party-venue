using System.Threading.RateLimiting;
using KidsPartyVenue.Infrastructure.Authentication;
using KidsPartyVenue.Presentation.RateLimiting;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.API.Extensions;

internal static class RateLimitingExtensions
{
    public static IServiceCollection AddRateLimiting(this IServiceCollection services)
    {
        services.AddOptions<AuthRateLimitOptions>()
            .BindConfiguration(AuthRateLimitOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<UploadRateLimitOptions>()
            .BindConfiguration(UploadRateLimitOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<SearchLogRateLimitOptions>()
            .BindConfiguration(SearchLogRateLimitOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<EventsRateLimitOptions>()
            .BindConfiguration(EventsRateLimitOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<ParseSearchRateLimitOptions>()
            .BindConfiguration(ParseSearchRateLimitOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            // Options are resolved per request so tests can override them after the host is built.
            options.AddPolicy(RateLimitPolicies.Auth, httpContext =>
            {
                AuthRateLimitOptions limits = httpContext.RequestServices
                    .GetRequiredService<IOptions<AuthRateLimitOptions>>().Value;

                return RateLimitPartition.GetFixedWindowLimiter(
                    httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = limits.PermitLimit,
                        Window = TimeSpan.FromSeconds(limits.WindowSeconds),
                        QueueLimit = 0
                    });
            });

            options.AddPolicy(RateLimitPolicies.SearchLog, httpContext =>
            {
                SearchLogRateLimitOptions limits = httpContext.RequestServices
                    .GetRequiredService<IOptions<SearchLogRateLimitOptions>>().Value;

                return RateLimitPartition.GetFixedWindowLimiter(
                    httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = limits.PermitLimit,
                        Window = TimeSpan.FromSeconds(limits.WindowSeconds),
                        QueueLimit = 0
                    });
            });

            options.AddPolicy(RateLimitPolicies.Events, httpContext =>
            {
                EventsRateLimitOptions limits = httpContext.RequestServices
                    .GetRequiredService<IOptions<EventsRateLimitOptions>>().Value;

                return RateLimitPartition.GetFixedWindowLimiter(
                    httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = limits.PermitLimit,
                        Window = TimeSpan.FromSeconds(limits.WindowSeconds),
                        QueueLimit = 0
                    });
            });

            options.AddPolicy(RateLimitPolicies.ParseSearch, httpContext =>
            {
                ParseSearchRateLimitOptions limits = httpContext.RequestServices
                    .GetRequiredService<IOptions<ParseSearchRateLimitOptions>>().Value;

                return RateLimitPartition.GetFixedWindowLimiter(
                    httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = limits.PermitLimit,
                        Window = TimeSpan.FromSeconds(limits.WindowSeconds),
                        QueueLimit = 0
                    });
            });

            options.AddPolicy(RateLimitPolicies.Uploads, httpContext =>
            {
                UploadRateLimitOptions limits = httpContext.RequestServices
                    .GetRequiredService<IOptions<UploadRateLimitOptions>>().Value;

                // Without a user the request ends in 401; the address keeps those apart from each other
                return RateLimitPartition.GetFixedWindowLimiter(
                    httpContext.User.FindFirst(CustomClaims.Sub)?.Value
                        ?? httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = limits.PermitLimit,
                        Window = TimeSpan.FromSeconds(limits.WindowSeconds),
                        QueueLimit = 0
                    });
            });
        });

        return services;
    }
}
