using KidsPartyVenue.Application.Abstractions.Search;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.Infrastructure.Search;

internal static class SearchExtensions
{
    internal static IServiceCollection AddSearch(this IServiceCollection services)
    {
        services.AddOptions<AnthropicOptions>()
            .BindConfiguration(AnthropicOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddHttpClient(nameof(AnthropicVenueQueryParser));
        services.AddSingleton<IVenueQueryParser, AnthropicVenueQueryParser>();
        services.AddHostedService<ParsingDisabledWarning>();

        return services;
    }
}
