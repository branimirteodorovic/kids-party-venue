using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers;
using KidsPartyVenue.Application.Providers.UpdateVenueAnswers;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;
using KidsPartyVenue.Presentation.Endpoints;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace KidsPartyVenue.Presentation.Providers;

internal sealed class UpdateVenueAnswers : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPut("providers/{providerId:guid}/venue-answers", async (
            Guid providerId,
            Request request,
            ICommandHandler<UpdateVenueAnswersCommand, ProviderVersionResponse> handler,
            CancellationToken cancellationToken) =>
        {
            var command = new UpdateVenueAnswersCommand(
                providerId,
                request.OwnCake,
                request.OwnCakeFee,
                request.OwnFoodAndDrinks,
                request.OwnFoodAndDrinksFee,
                request.Party,
                request.Allergies,
                request.CardPayment,
                request.ExtraChildren,
                request.OwnAnimator,
                // A null list or item reaches the validator, which rejects it
                request.Questions?.Select(q => q is null ? null! : new QuestionAndAnswer(q.Question, q.Answer)).ToList()!,
                request.Version);

            Result<ProviderVersionResponse> result = await handler.Handle(command, cancellationToken);

            return result.Match(Results.Ok, ApiResults.Problem);
        })
        .RequireAuthorization(AuthorizationPolicies.ProviderMember)
        .WithTags(Tags.Providers);
    }

    /// <summary>Every answer is optional; an omitted one is not answered.</summary>
    internal sealed class Request
    {
        public BringOwnRule? OwnCake { get; init; }

        /// <summary>In RSD; required when <see cref="OwnCake"/> is <c>WithFee</c>.</summary>
        public int? OwnCakeFee { get; init; }

        public BringOwnRule? OwnFoodAndDrinks { get; init; }

        /// <summary>In RSD; optional with <c>WithFee</c>, where omitted means by arrangement.</summary>
        public int? OwnFoodAndDrinksFee { get; init; }

        public PartyPrivacy? Party { get; init; }

        public string? Allergies { get; init; }

        public bool? CardPayment { get; init; }

        public string? ExtraChildren { get; init; }

        public BringOwnRule? OwnAnimator { get; init; }

        /// <summary>The owner's own questions, in order; an empty list clears them.</summary>
        public required List<QuestionRequest> Questions { get; init; }

        /// <summary>The version from the last read or update.</summary>
        public required uint Version { get; init; }
    }

    internal sealed class QuestionRequest
    {
        public string Question { get; init; } = string.Empty;

        public string Answer { get; init; } = string.Empty;
    }
}
