using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Users.ConfirmEmail;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Presentation.Endpoints;
using KidsPartyVenue.Presentation.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Users;

internal sealed class ConfirmEmail : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("auth/confirm-email", async (
            Request request,
            ICommandHandler<ConfirmEmailCommand> handler,
            CancellationToken cancellationToken) =>
        {
            Result result = await handler.Handle(new ConfirmEmailCommand(request.UserId, request.Token), cancellationToken);

            return result.Match(Results.NoContent, ApiResults.Problem);
        })
        .AllowAnonymous()
        .RequireRateLimiting(RateLimitPolicies.Auth)
        .WithTags(Tags.Users);
    }

    internal sealed class Request
    {
        public required Guid UserId { get; init; }

        public required string Token { get; init; }
    }
}
