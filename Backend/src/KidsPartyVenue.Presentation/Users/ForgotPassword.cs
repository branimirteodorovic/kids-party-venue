using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Users.ForgotPassword;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Presentation.Endpoints;
using KidsPartyVenue.Presentation.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Users;

internal sealed class ForgotPassword : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("auth/forgot-password", async (
            Request request,
            ICommandHandler<ForgotPasswordCommand> handler,
            CancellationToken cancellationToken) =>
        {
            Result result = await handler.Handle(new ForgotPasswordCommand(request.Email), cancellationToken);

            return result.Match(Results.NoContent, ApiResults.Problem);
        })
        .AllowAnonymous()
        .RequireRateLimiting(RateLimitPolicies.Auth)
        .WithTags(Tags.Users);
    }

    internal sealed class Request
    {
        public required string Email { get; init; }
    }
}
