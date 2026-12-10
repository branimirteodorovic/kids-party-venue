using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Offerings;
using KidsPartyVenue.Application.Offerings.UpdateOffering;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Presentation.Endpoints;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Offerings;

internal sealed class UpdateOffering : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPut("providers/{providerId:guid}/offerings/{offeringId:guid}", async (
            Guid providerId,
            Guid offeringId,
            Request request,
            ICommandHandler<UpdateOfferingCommand, OfferingVersionResponse> handler,
            CancellationToken cancellationToken) =>
        {
            Result<OfferingVersionResponse> result = await handler.Handle(
                new UpdateOfferingCommand(providerId, offeringId, request.ToTerms(), request.Version),
                cancellationToken);

            return result.Match(Results.Ok, ApiResults.Problem);
        })
        .RequireAuthorization(AuthorizationPolicies.ProviderMember)
        .WithTags(Tags.Offerings);
    }

    internal sealed class Request : OfferingRequest
    {
        /// <summary>The offering's version from the last read or update.</summary>
        public required uint Version { get; init; }
    }
}
