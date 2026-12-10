namespace KidsPartyVenue.Domain.Offerings;

/// <summary>An offering as the owner sends it; <see cref="Offering.Create"/> and <see cref="Offering.Change"/> check it.</summary>
public sealed record OfferingTerms(
    string Name,
    PricingModel PricingModel,
    decimal Price,
    decimal? WeekendPrice,
    int MinChildren,
    int? MaxChildren,
    int DurationMinutes,
    IReadOnlyList<string> IncludedItems,
    ExtraChildPrice? ExtraChild,
    GroupDiscount? GroupDiscount,
    IReadOnlyList<VariantText> Variants,
    IReadOnlyList<OptionText> Options);

