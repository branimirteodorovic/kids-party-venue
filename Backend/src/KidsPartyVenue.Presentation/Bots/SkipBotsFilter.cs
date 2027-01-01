using Microsoft.AspNetCore.Http;

namespace KidsPartyVenue.Presentation.Bots;

/// <summary>Answers a bot with 204 without calling the endpoint, for endpoints that count what parents do.</summary>
internal sealed class SkipBotsFilter : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next) =>
        BotUserAgent.IsBot(context.HttpContext.Request.Headers.UserAgent.ToString())
            ? Results.NoContent()
            : await next(context);
}
