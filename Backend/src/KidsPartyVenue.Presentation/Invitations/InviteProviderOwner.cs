using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Invitations.InviteProviderOwner;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Presentation.Endpoints;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Invitations;

internal sealed class InviteProviderOwner : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("admin/providers/{providerId:guid}/invitations", async (
            Guid providerId,
            Request request,
            ICommandHandler<InviteProviderOwnerCommand, InviteProviderOwnerResponse> handler,
            CancellationToken cancellationToken) =>
        {
            Result<InviteProviderOwnerResponse> result = await handler.Handle(
                new InviteProviderOwnerCommand(providerId, request.Email, request.Language),
                cancellationToken);

            // No Location header: a single invitation has no GET, only the profile's list
            return result.Match(response => Results.Created((string?)null, response), ApiResults.Problem);
        })
        .RequireAuthorization(Permissions.ProvidersCreate)
        .WithTags(Tags.Invitations);
    }

    internal sealed class Request
    {
        /// <summary>Omitted when the admin sends the link by hand; the response then has it.</summary>
        public string? Email { get; init; }

        /// <summary>The language of the email and of the page the link opens.</summary>
        public required Language Language { get; init; }
    }
}
