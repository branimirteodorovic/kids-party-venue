using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers;
using KidsPartyVenue.Application.Providers.UpdateProviderHighlights;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Presentation.Endpoints;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Providers;

internal sealed class UpdateProviderHighlights : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPut("providers/{providerId:guid}/highlights", async (
            Guid providerId,
            Request request,
            ICommandHandler<UpdateProviderHighlightsCommand, ProviderVersionResponse> handler,
            CancellationToken cancellationToken) =>
        {
            var command = new UpdateProviderHighlightsCommand(
                providerId,
                // A null list or item reaches the validator, which rejects it
                request.Highlights?.Select(h => h is null ? null! : new HighlightText(h.Icon, h.Title, h.Note)).ToList()!,
                request.Version);

            Result<ProviderVersionResponse> result = await handler.Handle(command, cancellationToken);

            return result.Match(Results.Ok, ApiResults.Problem);
        })
        .RequireAuthorization(AuthorizationPolicies.ProviderMember)
        .WithTags(Tags.Providers);
    }

    internal sealed class Request
    {
        /// <summary>The whole list, in order; an empty list clears it.</summary>
        public required List<HighlightRequest> Highlights { get; init; }

        /// <summary>The version from the last read or update.</summary>
        public required uint Version { get; init; }
    }

    internal sealed class HighlightRequest
    {
        /// <summary>An icon name the frontend knows, such as "square-parking".</summary>
        public string Icon { get; init; } = string.Empty;

        public string Title { get; init; } = string.Empty;

        public string? Note { get; init; }
    }
}
