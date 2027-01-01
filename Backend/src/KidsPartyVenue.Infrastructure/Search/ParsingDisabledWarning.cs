using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.Infrastructure.Search;

/// <summary>Says at startup that a server has no API key, which would otherwise only show in failed requests.</summary>
internal sealed class ParsingDisabledWarning(
    IOptions<AnthropicOptions> options,
    ILogger<ParsingDisabledWarning> logger) : IHostedService
{
    public Task StartAsync(CancellationToken cancellationToken)
    {
        if (!options.Value.IsEnabled)
        {
            logger.LogWarning("Searching in the parent's own words is turned off, because Anthropic:ApiKey is not set");
        }

        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
