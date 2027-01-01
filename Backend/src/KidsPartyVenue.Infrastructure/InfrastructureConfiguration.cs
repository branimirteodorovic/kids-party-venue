using Dapper;
using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Abstractions.Localization;
using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Data;
using KidsPartyVenue.Domain.Amenities;
using KidsPartyVenue.Domain.Cities;
using KidsPartyVenue.Domain.Engagement;
using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Offerings;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Users;
using KidsPartyVenue.Infrastructure.Amenities;
using KidsPartyVenue.Infrastructure.Auditing;
using KidsPartyVenue.Infrastructure.Authentication;
using KidsPartyVenue.Infrastructure.Authorization;
using KidsPartyVenue.Infrastructure.BackgroundJobs;
using KidsPartyVenue.Infrastructure.Caching;
using KidsPartyVenue.Infrastructure.Cities;
using KidsPartyVenue.Infrastructure.Clock;
using KidsPartyVenue.Infrastructure.Data;
using KidsPartyVenue.Infrastructure.Database;
using KidsPartyVenue.Infrastructure.Engagement;
using KidsPartyVenue.Infrastructure.Identity;
using KidsPartyVenue.Infrastructure.Imaging;
using KidsPartyVenue.Infrastructure.Invitations;
using KidsPartyVenue.Infrastructure.Localization;
using KidsPartyVenue.Infrastructure.Notifications;
using KidsPartyVenue.Infrastructure.Offerings;
using KidsPartyVenue.Infrastructure.Outbox;
using KidsPartyVenue.Infrastructure.Providers;
using KidsPartyVenue.Infrastructure.Search;
using KidsPartyVenue.Infrastructure.Storage;
using KidsPartyVenue.Infrastructure.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;

namespace KidsPartyVenue.Infrastructure;

public static class InfrastructureConfiguration
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration,
        string databaseConnectionString)
    {
        services.AddAuthenticationInternal();

        services.AddAuthorizationInternal();

        services.TryAddSingleton<IDateTimeProvider, DateTimeProvider>();

        // One data source (connection pool) shared by Dapper, EF Core and the health check
        // Created by the container, which then closes the connections when the host stops
        services.TryAddSingleton(_ => new NpgsqlDataSourceBuilder(databaseConnectionString)
            .UseNetTopologySuite()
            .Build());
        services.TryAddScoped<IDbConnectionFactory, DbConnectionFactory>();

        // Scoped like the context, so each request's interceptors see only their own pending rows
        services.AddScoped<AuditInterceptor>();
        services.AddScoped<OutboxInterceptor>();
        services.AddDbContext<KidsPartyVenueDbContext>((serviceProvider, options) =>
            options
                .UseNpgsql(
                    serviceProvider.GetRequiredService<NpgsqlDataSource>(),
                    npgsqlOptions => npgsqlOptions.UseNetTopologySuite())
                .UseSnakeCaseNamingConvention()
                .AddInterceptors(
                    serviceProvider.GetRequiredService<AuditInterceptor>(),
                    serviceProvider.GetRequiredService<OutboxInterceptor>())
                // VenueAnswers has only optional values, and a row with none of them set reading back as null is intended
                .ConfigureWarnings(warnings => warnings.Ignore(RelationalEventId.OptionalDependentWithoutIdentifyingPropertyWarning)));

        services.AddScoped<IUnitOfWork>(sp => sp.GetRequiredService<KidsPartyVenueDbContext>());
        services.AddScoped<IUserContext, UserContext>();
        services.AddScoped<ILanguageContext, LanguageContext>();

        services.AddScoped<IUserProfileRepository, UserProfileRepository>();
        services.AddScoped<ICityRepository, CityRepository>();
        services.AddScoped<IDistrictRepository, DistrictRepository>();
        services.AddScoped<IProviderRepository, ProviderRepository>();
        services.AddScoped<ISearchLogRepository, SearchLogRepository>();
        services.AddScoped<IEngagementEventRepository, EngagementEventRepository>();
        services.AddScoped<IProviderInvitationRepository, ProviderInvitationRepository>();
        services.AddSingleton<IInvitationTokenService, InvitationTokenService>();
        services.AddScoped<IOfferingRepository, OfferingRepository>();
        services.AddScoped<IAmenityRepository, AmenityRepository>();

        SqlMapper.AddTypeHandler(new GenericArrayHandler<string>());

        services.AddHybridCache(o => o.DefaultEntryOptions = new() 
        {
            Expiration = TimeSpan.FromMinutes(configuration.GetValue("Caching:DefaultExpirationInMinutes", 5)) 
        });
        services.TryAddSingleton<ICacheService, CacheService>();

        services.AddNotifications();

        services.AddFileStorage();

        services.AddImaging();

        services.AddSearch();

        services.AddSingleton<OutboxProcessor>();

        services.AddBackgroundJobs(configuration, databaseConnectionString);

        return services;
    }
}
