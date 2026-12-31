using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Paging;
using KidsPartyVenue.Application.Providers.SearchProviders;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Presentation.Endpoints;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Providers;

internal sealed class SearchProviders : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        // Wins over providers/{slug}, so "search" is a reserved slug (ProviderSlug)
        app.MapGet("providers/search", async (
            string city,
            ProviderCategory category,
            string? text,
            int? children,
            int? adults,
            AgeGroup[] ages,
            string[] districts,
            string[] amenities,
            bool? ownCake,
            bool? ownFood,
            decimal? pricePerChildFrom,
            decimal? pricePerChildTo,
            decimal? budget,
            ProviderSort? sort,
            int? page,
            int? pageSize,
            IQueryHandler<SearchProvidersQuery, PagedResponse<ProviderSearchResponse>> handler,
            CancellationToken cancellationToken) =>
        {
            var query = new SearchProvidersQuery(city, category)
            {
                Text = text,
                Children = children,
                Adults = adults,
                Ages = ages,
                Districts = districts,
                Amenities = amenities,
                OwnCake = ownCake ?? false,
                OwnFood = ownFood ?? false,
                PricePerChildFrom = pricePerChildFrom,
                PricePerChildTo = pricePerChildTo,
                Budget = budget,
                Sort = sort ?? ProviderSort.Recommended,
                Page = page ?? 1,
                PageSize = pageSize ?? SearchProvidersQuery.DefaultPageSize
            };

            Result<PagedResponse<ProviderSearchResponse>> result = await handler.Handle(query, cancellationToken);

            return result.Match(Results.Ok, ApiResults.Problem);
        })
        .AllowAnonymous()
        .WithTags(Tags.Providers);
    }
}
