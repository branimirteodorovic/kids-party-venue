using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers;
using KidsPartyVenue.Application.Providers.UpdateProviderMedia;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Presentation.Endpoints;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Providers;

internal sealed class UpdateProviderMedia : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPut("providers/{providerId:guid}/media", async (
            Guid providerId,
            Request request,
            ICommandHandler<UpdateProviderMediaCommand, ProviderVersionResponse> handler,
            CancellationToken cancellationToken) =>
        {
            var command = new UpdateProviderMediaCommand(
                providerId,
                // A null list or item reaches the validator, which rejects it
                request.Media?.Select(m => m is null ? null! : new MediaCaption(m.Id, m.Caption)).ToList()!,
                request.Version);

            Result<ProviderVersionResponse> result = await handler.Handle(command, cancellationToken);

            return result.Match(Results.Ok, ApiResults.Problem);
        })
        .RequireAuthorization(AuthorizationPolicies.ProviderMember)
        .WithTags(Tags.Providers);
    }

    internal sealed class Request
    {
        /// <summary>Every photo of the profile once, in the new order; the first is the cover.</summary>
        public required List<MediaRequest> Media { get; init; }

        /// <summary>The version from the last read or update.</summary>
        public required uint Version { get; init; }
    }

    internal sealed class MediaRequest
    {
        public required Guid Id { get; init; }

        /// <summary>Omitted or blank for no caption.</summary>
        public string? Caption { get; init; }
    }
}
