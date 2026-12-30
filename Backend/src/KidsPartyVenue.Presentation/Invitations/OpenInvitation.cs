using KidsPartyVenue.Application.Invitations.OpenInvitation;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Presentation.Endpoints;
using KidsPartyVenue.Presentation.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Invitations;

internal sealed class OpenInvitation : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        // The token is in the body, because paths end up in the request log
        app.MapPost("claim/open", async (
            Request request,
            ICommandHandler<OpenInvitationCommand, OpenInvitationResponse> handler,
            CancellationToken cancellationToken) =>
        {
            Result<OpenInvitationResponse> result = await handler.Handle(
                new OpenInvitationCommand(request.Token), cancellationToken);

            return result.Match(Results.Ok, ApiResults.Problem);
        })
        .AllowAnonymous()
        .RequireRateLimiting(RateLimitPolicies.Auth)
        .WithTags(Tags.Invitations);
    }

    internal sealed class Request
    {
        public required string Token { get; init; }
    }
}
