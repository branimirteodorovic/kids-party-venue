using Microsoft.Extensions.Logging;

namespace KidsPartyVenue.IntegrationTests.Search;

/// <summary>Sends the logs of every category to one list.</summary>
internal sealed class ListLoggerFactory(List<(LogLevel Level, string Message, Exception? Exception)> logs) : ILoggerFactory
{
    public void AddProvider(ILoggerProvider provider)
    {
    }

    public ILogger CreateLogger(string categoryName) => new ListLogger<object>(logs);

    public void Dispose()
    {
    }
}
