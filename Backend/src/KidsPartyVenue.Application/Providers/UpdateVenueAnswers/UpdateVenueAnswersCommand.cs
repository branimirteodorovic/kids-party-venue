using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.Application.Providers.UpdateVenueAnswers;

/// <summary>Replaces a venue's answers to parents' questions and the owner's own questions as a whole.</summary>
public sealed record UpdateVenueAnswersCommand(
    Guid ProviderId,
    BringOwnRule? OwnCake,
    int? OwnCakeFee,
    BringOwnRule? OwnFoodAndDrinks,
    int? OwnFoodAndDrinksFee,
    PartyPrivacy? Party,
    string? Allergies,
    bool? CardPayment,
    string? ExtraChildren,
    BringOwnRule? OwnAnimator,
    IReadOnlyList<QuestionAndAnswer> Questions,
    uint Version) : ICommand<ProviderVersionResponse>;
