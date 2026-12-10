using System.Text.Json.Serialization;
using KidsPartyVenue.Domain.Offerings;

namespace KidsPartyVenue.Application.Offerings;

/// <summary>An active offering as the editor and the public page show it.</summary>
public sealed record OfferingResponse
{
    public Guid Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public PricingModel PricingModel { get; init; }

    /// <summary>Whole dinars, per child or for the whole party; on weekdays, or every day without a weekend price.</summary>
    public decimal Price { get; init; }

    /// <summary>The price on Saturday and Sunday, when set.</summary>
    public decimal? WeekendPrice { get; init; }
    public int MinChildren { get; init; }
    public int? MaxChildren { get; init; }
    public int DurationMinutes { get; init; }

    /// <summary>What the price includes, in order.</summary>
    public List<string> IncludedItems { get; init; } = [];

    /// <summary>Flat prices only.</summary>
    public ExtraChildResponse? ExtraChild { get; init; }

    /// <summary>Per-child prices only.</summary>
    public GroupDiscountResponse? GroupDiscount { get; init; }
    public List<OfferingVariantResponse> Variants { get; init; } = [];

    /// <summary>The parent picks one of them when there are any.</summary>
    public List<OfferingOptionResponse> Options { get; init; } = [];

    /// <summary>The row version the editor sends with its next change; left out on the public page.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public uint? Version { get; init; }
}
