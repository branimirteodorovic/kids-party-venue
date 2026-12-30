using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Users.ResetPassword;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Presentation.Endpoints;
using KidsPartyVenue.Presentation.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Users;

internal sealed class ResetPassword : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("auth/reset-password", async (
            Request request,
            ICommandHandler<ResetPasswordCommand> handler,
            CancellationToken cancellationToken) =>
        {
            Result result = await handler.Handle(new ResetPasswordCommand(request.UserId, request.Token, request.Password), cancellationToken);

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

        public required string Password { get; init; }
    }
}
