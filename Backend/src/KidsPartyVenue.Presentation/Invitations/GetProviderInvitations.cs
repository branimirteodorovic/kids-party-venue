using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Invitations.GetProviderInvitations;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Presentation.Endpoints;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Invitations;

internal sealed class GetProviderInvitations : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("admin/providers/{providerId:guid}/invitations", async (
            Guid providerId,
            IQueryHandler<GetProviderInvitationsQuery, List<ProviderInvitationResponse>> handler,
            CancellationToken cancellationToken) =>
        {
            Result<List<ProviderInvitationResponse>> result = await handler.Handle(
                new GetProviderInvitationsQuery(providerId), cancellationToken);

            return result.Match(Results.Ok, ApiResults.Problem);
        })
        .RequireAuthorization(Permissions.ProvidersCreate)
        .WithTags(Tags.Invitations);
    }
}
