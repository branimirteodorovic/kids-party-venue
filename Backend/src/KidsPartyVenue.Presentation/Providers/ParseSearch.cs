using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers.ParseSearch;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Presentation.Endpoints;
using KidsPartyVenue.Presentation.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Providers;

internal sealed class ParseSearch : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        // A POST, because a text in the URL would end up in server and proxy logs
        app.MapPost("providers/search/parse", async (
            Request request,
            IQueryHandler<ParseSearchQuery, ParseSearchResponse> handler,
            CancellationToken cancellationToken) =>
        {
            Result<ParseSearchResponse> result = await handler.Handle(
                new ParseSearchQuery(request.City, request.Category, request.Text),
                cancellationToken);

            return result.Match(Results.Ok, ApiResults.Problem);
        })
        .AllowAnonymous()
        .RequireRateLimiting(RateLimitPolicies.ParseSearch)
        .WithTags(Tags.Providers);
    }

    internal sealed class Request
    {
        public required string City { get; init; }
        public required ProviderCategory Category { get; init; }

        /// <summary>The party in the parent's own words.</summary>
        public required string Text { get; init; }
    }
}
