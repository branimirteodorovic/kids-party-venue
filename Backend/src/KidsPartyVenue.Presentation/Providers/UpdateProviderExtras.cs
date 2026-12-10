using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers;
using KidsPartyVenue.Application.Providers.UpdateProviderExtras;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Presentation.Endpoints;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Providers;

internal sealed class UpdateProviderExtras : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPut("providers/{providerId:guid}/extras", async (
            Guid providerId,
            Request request,
            ICommandHandler<UpdateProviderExtrasCommand, ProviderVersionResponse> handler,
            CancellationToken cancellationToken) =>
        {
            var command = new UpdateProviderExtrasCommand(
                providerId,
                // A null list or item reaches the validator, which rejects it
                request.Extras?.Select(e => e is null ? null! : new ExtraText(e.Id, e.Name, e.Note, e.Price)).ToList()!,
                request.Version);

            Result<ProviderVersionResponse> result = await handler.Handle(command, cancellationToken);

            return result.Match(Results.Ok, ApiResults.Problem);
        })
        .RequireAuthorization(AuthorizationPolicies.ProviderMember)
        .WithTags(Tags.Providers);
    }

    internal sealed class Request
    {
        /// <summary>The whole list, in order: with the ID of an existing extra to keep it, without one for a new one.</summary>
        public required List<ExtraRequest> Extras { get; init; }

        /// <summary>The version from the last read or update.</summary>
        public required uint Version { get; init; }
    }

    internal sealed class ExtraRequest
    {
        /// <summary>An existing extra's ID to keep it; omitted for a new one.</summary>
        public Guid? Id { get; init; }

        public string Name { get; init; } = string.Empty;

        /// <summary>A short qualifier such as "2 kg" or "1 sat".</summary>
        public string? Note { get; init; }

        /// <summary>Whole dinars.</summary>
        public decimal Price { get; init; }
    }
}
