using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.Infrastructure.Storage;

/// <summary>The CDN in front of R2. It keeps serving a deleted file until its URL is purged.</summary>
internal sealed class CloudflareCache(IHttpClientFactory httpClientFactory, IOptions<MediaOptions> options)
{
    /// <summary>Throws unless Cloudflare accepted the purge.</summary>
    public async Task PurgeAsync(string url, CancellationToken cancellationToken)
    {
        R2Options r2 = options.Value.R2;
        using HttpClient client = httpClientFactory.CreateClient(nameof(CloudflareCache));
        using var request = new HttpRequestMessage(
            HttpMethod.Post, $"https://api.cloudflare.com/client/v4/zones/{r2.ZoneId}/purge_cache");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", r2.PurgeToken);
        request.Content = JsonContent.Create(new { files = new[] { url } });

        using HttpResponseMessage response = await client.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            string body = await response.Content.ReadAsStringAsync(cancellationToken);

            throw new HttpRequestException(
                $"Cloudflare answered {(int)response.StatusCode} to the purge of {url}: {body}", null, response.StatusCode);
        }

        PurgeResponse? result = await response.Content.ReadFromJsonAsync<PurgeResponse>(cancellationToken);
        if (result is not { Success: true })
        {
            throw new HttpRequestException($"Cloudflare did not accept the purge of {url}.");
        }
    }

    private sealed record PurgeResponse(bool Success);
}
