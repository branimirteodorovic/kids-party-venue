using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Offerings;
using KidsPartyVenue.Application.Offerings.ReorderOfferings;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Presentation.Endpoints;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Offerings;

internal sealed class ReorderOfferings : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPut("providers/{providerId:guid}/offerings/order", async (
            Guid providerId,
            Request request,
            ICommandHandler<ReorderOfferingsCommand, IReadOnlyList<OfferingVersionResponse>> handler,
            CancellationToken cancellationToken) =>
        {
            // A null list reaches the validator, which rejects it
            Result<IReadOnlyList<OfferingVersionResponse>> result = await handler.Handle(
                new ReorderOfferingsCommand(providerId, request.OfferingIds!),
                cancellationToken);

            return result.Match(Results.Ok, ApiResults.Problem);
        })
        .RequireAuthorization(AuthorizationPolicies.ProviderMember)
        .WithTags(Tags.Offerings);
    }

    internal sealed class Request
    {
        /// <summary>Every active offering's ID once, in the new order.</summary>
        public List<Guid>? OfferingIds { get; init; }
    }
}
