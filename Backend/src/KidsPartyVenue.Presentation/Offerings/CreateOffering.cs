using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Offerings;
using KidsPartyVenue.Application.Offerings.CreateOffering;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Presentation.Endpoints;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Offerings;

internal sealed class CreateOffering : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("providers/{providerId:guid}/offerings", async (
            Guid providerId,
            OfferingRequest request,
            ICommandHandler<CreateOfferingCommand, OfferingVersionResponse> handler,
            CancellationToken cancellationToken) =>
        {
            Result<OfferingVersionResponse> result = await handler.Handle(
                new CreateOfferingCommand(providerId, request.ToTerms()),
                cancellationToken);

            // The provider editor read (1.9) lists the new offering
            return result.Match(response => Results.Created($"/providers/{providerId}", response), ApiResults.Problem);
        })
        .RequireAuthorization(AuthorizationPolicies.ProviderMember)
        .WithTags(Tags.Offerings);
    }
}
