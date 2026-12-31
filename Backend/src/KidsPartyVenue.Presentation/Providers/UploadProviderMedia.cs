using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers.UploadProviderMedia;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Media;
using KidsPartyVenue.Presentation.Endpoints;
using KidsPartyVenue.Presentation.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Providers;

internal sealed class UploadProviderMedia : IEndpoint
{
    // A little above the photo limit, so a photo slightly over it still gets Media.FileTooLarge (3.2). The server stops
    // anything larger with an empty 413 and closes the connection.
    private const int MaxRequestSizeInBytes = PhotoLimits.MaxFileSizeInBytes + 1024 * 1024;

    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("providers/{providerId:guid}/media", async (
            Guid providerId,
            IFormFile file,
            ICommandHandler<UploadProviderMediaCommand, UploadProviderMediaResponse> handler,
            CancellationToken cancellationToken) =>
        {
            await using Stream photo = file.OpenReadStream();

            Result<UploadProviderMediaResponse> result = await handler.Handle(
                new UploadProviderMediaCommand(providerId, photo), cancellationToken);

            // The provider editor read (1.9) lists the new photo
            return result.Match(response => Results.Created($"/providers/{providerId}", response), ApiResults.Problem);
        })
        .RequireAuthorization(AuthorizationPolicies.ProviderMember)
        .RequireRateLimiting(RateLimitPolicies.Uploads)
        .WithMetadata(new RequestSizeLimitAttribute(MaxRequestSizeInBytes))
        // The API takes a bearer token, never a cookie, so another site can't send this form for the user
        .DisableAntiforgery()
        .WithTags(Tags.Providers);
    }
}
