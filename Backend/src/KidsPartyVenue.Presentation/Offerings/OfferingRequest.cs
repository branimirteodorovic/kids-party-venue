using KidsPartyVenue.Domain.Offerings;

namespace KidsPartyVenue.Presentation.Offerings;

/// <summary>The body of creating and updating an offering; every field is replaced.</summary>
internal class OfferingRequest
{
    public required string Name { get; init; }

    public required PricingModel PricingModel { get; init; }

    /// <summary>Whole dinars; on weekdays, or every day without a weekend price.</summary>
    public required decimal Price { get; init; }

    /// <summary>Saturday and Sunday, when it differs.</summary>
    public decimal? WeekendPrice { get; init; }

    public required int MinChildren { get; init; }

    public int? MaxChildren { get; init; }

    public required int DurationMinutes { get; init; }

    /// <summary>What the price includes, in order.</summary>
    public List<string> IncludedItems { get; init; } = [];

    /// <summary>Flat prices only.</summary>
    public ExtraChildRequest? ExtraChild { get; init; }

    /// <summary>Per-child prices only.</summary>
    public GroupDiscountRequest? GroupDiscount { get; init; }

    /// <summary>The whole list, in order: with the ID of an existing variant to keep it, without one for a new one.</summary>
    public List<VariantRequest> Variants { get; init; } = [];

    /// <summary>The whole list, in order, as for variants.</summary>
    public List<OptionRequest> Options { get; init; } = [];

    // A null list or item reaches the validator, which rejects it
    public OfferingTerms ToTerms() =>
        new(
            Name,
            PricingModel,
            Price,
            WeekendPrice,
            MinChildren,
            MaxChildren,
            DurationMinutes,
            IncludedItems!,
            ExtraChild is null ? null : new ExtraChildPrice(ExtraChild.IncludedChildren, ExtraChild.PricePerChild),
            GroupDiscount is null ? null : new GroupDiscount(GroupDiscount.FromChildren, GroupDiscount.Percent),
            Variants?.Select(v => v is null ? null! : new VariantText(v.Id, v.Name, v.Surcharge)).ToList()!,
            Options?.Select(o => o is null ? null! : new OptionText(o.Id, o.Name)).ToList()!);
}
