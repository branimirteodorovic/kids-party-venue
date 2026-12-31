using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Invitations.ClaimProvider;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Presentation.Endpoints;
using KidsPartyVenue.Presentation.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Invitations;

internal sealed class ClaimProvider : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("claim", async (
            Request request,
            ICommandHandler<ClaimProviderCommand, ClaimProviderResponse> handler,
            CancellationToken cancellationToken) =>
        {
            Result<ClaimProviderResponse> result = await handler.Handle(
                new ClaimProviderCommand(request.Token), cancellationToken);

            return result.Match(Results.Ok, ApiResults.Problem);
        })
        // Admins don't have it, so one who opens a link can't take the profile over by accident
        .RequireAuthorization(Permissions.ProvidersRegister)
        .RequireRateLimiting(RateLimitPolicies.Auth)
        .WithTags(Tags.Invitations);
    }

    internal sealed class Request
    {
        public required string Token { get; init; }
    }
}
