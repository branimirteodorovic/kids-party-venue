using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Users.ResendConfirmationEmail;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Presentation.Endpoints;
using KidsPartyVenue.Presentation.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Users;

internal sealed class ResendConfirmationEmail : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("users/me/email-confirmation", async (
            ICommandHandler<ResendConfirmationEmailCommand> handler,
            CancellationToken cancellationToken) =>
        {
            Result result = await handler.Handle(new ResendConfirmationEmailCommand(), cancellationToken);

            return result.Match(Results.NoContent, ApiResults.Problem);
        })
        .RequireAuthorization(Permissions.UsersUpdateSelf)
        .RequireRateLimiting(RateLimitPolicies.Auth)
        .WithTags(Tags.Users);
    }
}
