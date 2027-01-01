using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers.LogSearch;
using KidsPartyVenue.Application.Providers.SearchProviders;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Presentation.Bots;
using KidsPartyVenue.Presentation.Endpoints;
using KidsPartyVenue.Presentation.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Providers;

internal sealed class LogSearch : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("providers/search/log", async (
            Request request,
            ICommandHandler<LogSearchCommand> handler,
            CancellationToken cancellationToken) =>
        {
            Result result = await handler.Handle(request.ToCommand(), cancellationToken);

            return result.Match(Results.NoContent, ApiResults.Problem);
        })
        .AllowAnonymous()
        .AddEndpointFilter<SkipBotsFilter>()
        .RequireRateLimiting(RateLimitPolicies.SearchLog)
        .WithTags(Tags.Providers);
    }

    /// <summary>The filters are named as in the search. The text isn't sent, because it can hold a name or a phone number.</summary>
    internal sealed class Request
    {
        /// <summary>A random UUID for this search; sending it again replaces the filters and the result count.</summary>
        public required Guid SearchId { get; init; }

        public required string City { get; init; }
        public required ProviderCategory Category { get; init; }
        public int? Children { get; init; }
        public int? Adults { get; init; }
        public List<AgeGroup>? Ages { get; init; }
        public List<string>? Districts { get; init; }
        public List<string>? Amenities { get; init; }
        public bool OwnCake { get; init; }
        public bool OwnFood { get; init; }
        public decimal? PricePerChildFrom { get; init; }
        public decimal? PricePerChildTo { get; init; }
        public decimal? Budget { get; init; }

        /// <summary>Whether the search had text.</summary>
        public required bool HasText { get; init; }

        public required Language Language { get; init; }

        /// <summary>The <c>totalCount</c> of the search.</summary>
        public required int ResultCount { get; init; }

        public LogSearchCommand ToCommand() =>
            new(
                SearchId,
                new SearchProvidersQuery(City, Category)
                {
                    Children = Children,
                    Adults = Adults,
                    Ages = Ages ?? [],
                    Districts = Districts ?? [],
                    Amenities = Amenities ?? [],
                    OwnCake = OwnCake,
                    OwnFood = OwnFood,
                    PricePerChildFrom = PricePerChildFrom,
                    PricePerChildTo = PricePerChildTo,
                    Budget = Budget
                },
                HasText,
                Language,
                ResultCount);
    }
}
