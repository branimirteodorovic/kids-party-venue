using KidsPartyVenue.Application.Engagement.RecordEvents;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Engagement;
using KidsPartyVenue.Presentation.Bots;
using KidsPartyVenue.Presentation.Endpoints;
using KidsPartyVenue.Presentation.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Engagement;

internal sealed class RecordEvents : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("events", async (
            Request request,
            ICommandHandler<RecordEventsCommand> handler,
            CancellationToken cancellationToken) =>
        {
            Result result = await handler.Handle(request.ToCommand(), cancellationToken);

            return result.Match(Results.NoContent, ApiResults.Problem);
        })
        .AllowAnonymous()
        .AddEndpointFilter<SkipBotsFilter>()
        .RequireRateLimiting(RateLimitPolicies.Events)
        .WithTags(Tags.Events);
    }

    internal sealed class Request
    {
        public required List<Item?>? Events { get; init; }

        // A null in the list has no provider, which the validator rejects
        public RecordEventsCommand ToCommand() =>
            new([.. (Events ?? []).Select(e => new EngagementEventInput(e?.Type ?? default, e?.ProviderId ?? Guid.Empty, e?.Position))]);
    }

    internal sealed class Item
    {
        public required EngagementEventType Type { get; init; }

        public required Guid ProviderId { get; init; }

        /// <summary>The place in the whole result list, counted from 1 across pages. Only for a search impression.</summary>
        public int? Position { get; init; }
    }
}
