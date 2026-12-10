using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Offerings.ArchiveOffering;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Presentation.Endpoints;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Offerings;

internal sealed class ArchiveOffering : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        // A DELETE for the client; the row stays for the inquiries that point at it
        app.MapDelete("providers/{providerId:guid}/offerings/{offeringId:guid}", async (
            Guid providerId,
            Guid offeringId,
            uint version,
            ICommandHandler<ArchiveOfferingCommand> handler,
            CancellationToken cancellationToken) =>
        {
            Result result = await handler.Handle(new ArchiveOfferingCommand(providerId, offeringId, version), cancellationToken);

            return result.Match(Results.NoContent, ApiResults.Problem);
        })
        .RequireAuthorization(AuthorizationPolicies.ProviderMember)
        .WithTags(Tags.Offerings);
    }
}
