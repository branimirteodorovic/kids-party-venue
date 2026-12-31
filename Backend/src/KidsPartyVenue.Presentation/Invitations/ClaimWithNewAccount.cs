using KidsPartyVenue.Application.Invitations.ClaimWithNewAccount;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Presentation.Endpoints;
using KidsPartyVenue.Presentation.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Invitations;

internal sealed class ClaimWithNewAccount : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("claim/register", async (
            Request request,
            ICommandHandler<ClaimWithNewAccountCommand, ClaimWithNewAccountResponse> handler,
            CancellationToken cancellationToken) =>
        {
            var command = new ClaimWithNewAccountCommand(
                request.Token, request.FullName, request.Password, request.Email, request.PreferredLanguage);

            Result<ClaimWithNewAccountResponse> result = await handler.Handle(command, cancellationToken);

            return result.Match(Results.Ok, ApiResults.Problem);
        })
        .AllowAnonymous()
        .RequireRateLimiting(RateLimitPolicies.Auth)
        .WithTags(Tags.Invitations);
    }

    internal sealed class Request
    {
        public required string Token { get; init; }

        public required string FullName { get; init; }

        public required string Password { get; init; }

        /// <summary>Needed only when the invitation was sent by hand.</summary>
        public string? Email { get; init; }

        /// <summary>When omitted, the request language is used.</summary>
        public Language? PreferredLanguage { get; init; }
    }
}
