using Microsoft.Extensions.Logging;

namespace KidsPartyVenue.IntegrationTests.Search;

/// <summary>Keeps every log entry in a list.</summary>
internal sealed class ListLogger<T>(List<(LogLevel Level, string Message, Exception? Exception)> logs) : ILogger<T>
{
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

    public bool IsEnabled(LogLevel logLevel) => true;

    public void Log<TState>(
        LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
    {
        lock (logs)
        {
            logs.Add((logLevel, formatter(state, exception), exception));
        }
    }
}
