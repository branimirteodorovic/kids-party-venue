namespace KidsPartyVenue.Domain.Venues;

/// <summary>
/// A venue's answers to the questions parents ask before booking. Every answer is optional: null means the owner
/// hasn't answered it, and the page leaves the question out.
/// </summary>
public sealed record VenueAnswers
{
    public const int FeeLimit = 20_000;
    public const int TextMaxLength = 1000;

    private VenueAnswers(
        BringOwnRule? ownCake,
        int? ownCakeFee,
        BringOwnRule? ownFoodAndDrinks,
        int? ownFoodAndDrinksFee,
        PartyPrivacy? party,
        string? allergies,
        bool? cardPayment,
        string? extraChildren,
        BringOwnRule? ownAnimator)
    {
        OwnCake = ownCake;
        OwnCakeFee = ownCakeFee;
        OwnFoodAndDrinks = ownFoodAndDrinks;
        OwnFoodAndDrinksFee = ownFoodAndDrinksFee;
        Party = party;
        Allergies = allergies;
        CardPayment = cardPayment;
        ExtraChildren = extraChildren;
        OwnAnimator = ownAnimator;
    }

    public BringOwnRule? OwnCake { get; }

    /// <summary>In RSD; set exactly when <see cref="OwnCake"/> is <see cref="BringOwnRule.WithFee"/>.</summary>
    public int? OwnCakeFee { get; }

    /// <summary>Food and drinks the parents bring for the adults.</summary>
    public BringOwnRule? OwnFoodAndDrinks { get; }

    /// <summary>In RSD; optional with <see cref="BringOwnRule.WithFee"/>, where null means by arrangement.</summary>
    public int? OwnFoodAndDrinksFee { get; }

    public PartyPrivacy? Party { get; }

    /// <summary>How the venue handles a child's allergy.</summary>
    public string? Allergies { get; }

    /// <summary>Whether parents can pay by card at the venue.</summary>
    public bool? CardPayment { get; }

    /// <summary>What happens when more children come than were booked.</summary>
    public string? ExtraChildren { get; }

    /// <summary>The parents' own animator or a mascot; a fee is always by arrangement.</summary>
    public BringOwnRule? OwnAnimator { get; }

    public bool IsEmpty =>
        OwnCake is null && OwnFoodAndDrinks is null && Party is null && Allergies is null
        && CardPayment is null && ExtraChildren is null && OwnAnimator is null;

    public static Result<VenueAnswers> Create(
        BringOwnRule? ownCake,
        int? ownCakeFee,
        BringOwnRule? ownFoodAndDrinks,
        int? ownFoodAndDrinksFee,
        PartyPrivacy? party,
        string? allergies,
        bool? cardPayment,
        string? extraChildren,
        BringOwnRule? ownAnimator)
    {
        if (!IsDefined(ownCake) || !IsDefined(ownFoodAndDrinks) || !IsDefined(ownAnimator))
        {
            return Result.Failure<VenueAnswers>(VenueAnswersErrors.UnknownRule);
        }

        if (party is PartyPrivacy value && !Enum.IsDefined(value))
        {
            return Result.Failure<VenueAnswers>(VenueAnswersErrors.UnknownPartyPrivacy);
        }

        if (ownCake == BringOwnRule.WithFee && ownCakeFee is null)
        {
            return Result.Failure<VenueAnswers>(VenueAnswersErrors.CakeFeeRequired);
        }

        if ((ownCakeFee is not null && ownCake != BringOwnRule.WithFee)
            || (ownFoodAndDrinksFee is not null && ownFoodAndDrinks != BringOwnRule.WithFee))
        {
            return Result.Failure<VenueAnswers>(VenueAnswersErrors.FeeNotAllowed);
        }

        if (ownCakeFee is < 1 or > FeeLimit || ownFoodAndDrinksFee is < 1 or > FeeLimit)
        {
            return Result.Failure<VenueAnswers>(VenueAnswersErrors.InvalidFee);
        }

        string? trimmedAllergies = Trim(allergies);
        string? trimmedExtraChildren = Trim(extraChildren);
        if (trimmedAllergies?.Length > TextMaxLength || trimmedExtraChildren?.Length > TextMaxLength)
        {
            return Result.Failure<VenueAnswers>(VenueAnswersErrors.TextTooLong);
        }

        return new VenueAnswers(
            ownCake,
            ownCakeFee,
            ownFoodAndDrinks,
            ownFoodAndDrinksFee,
            party,
            trimmedAllergies,
            cardPayment,
            trimmedExtraChildren,
            ownAnimator);
    }

    private static bool IsDefined(BringOwnRule? rule) => rule is not BringOwnRule value || Enum.IsDefined(value);

    private static string? Trim(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();
}
