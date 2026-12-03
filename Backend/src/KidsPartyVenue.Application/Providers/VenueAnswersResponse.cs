using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.Application.Providers;

/// <summary>Null fields are questions the venue hasn't answered.</summary>
public sealed record VenueAnswersResponse(
    BringOwnRule? OwnCake,
    int? OwnCakeFee,
    BringOwnRule? OwnFoodAndDrinks,
    int? OwnFoodAndDrinksFee,
    PartyPrivacy? Party,
    string? Allergies,
    bool? CardPayment,
    string? ExtraChildren,
    BringOwnRule? OwnAnimator);
