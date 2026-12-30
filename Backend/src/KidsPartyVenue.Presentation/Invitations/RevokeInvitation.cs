using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Invitations.RevokeInvitation;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Presentation.Endpoints;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Invitations;

internal sealed class RevokeInvitation : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("admin/providers/{providerId:guid}/invitations/{invitationId:guid}/revoke", async (
            Guid providerId,
            Guid invitationId,
            ICommandHandler<RevokeInvitationCommand> handler,
            CancellationToken cancellationToken) =>
        {
            Result result = await handler.Handle(new RevokeInvitationCommand(providerId, invitationId), cancellationToken);

            return result.Match(Results.NoContent, ApiResults.Problem);
        })
        .RequireAuthorization(Permissions.ProvidersCreate)
        .WithTags(Tags.Invitations);
    }
}
