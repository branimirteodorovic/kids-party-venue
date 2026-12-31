using System.Collections.Concurrent;

namespace KidsPartyVenue.IntegrationTests.Storage;

/// <summary>Records every request and answers it without a network.</summary>
internal sealed class StubHttpHandler(Func<HttpResponseMessage> respond) : HttpMessageHandler
{
    public ConcurrentQueue<StubHttpRequest> Requests { get; } = [];

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken cancellationToken)
    {
        string body = request.Content is null ? string.Empty : await request.Content.ReadAsStringAsync(cancellationToken);
        Requests.Enqueue(new StubHttpRequest(
            request.Method,
            request.RequestUri!.ToString(),
            request.Headers.ToDictionary(h => h.Key, h => string.Join(", ", h.Value), StringComparer.OrdinalIgnoreCase),
            body));

        HttpResponseMessage response = respond();
        response.RequestMessage = request;

        return response;
    }
}
