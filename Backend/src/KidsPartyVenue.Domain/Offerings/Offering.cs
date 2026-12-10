using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Domain.Offerings;

/// <summary>
/// A package a provider sells ("Osnovni", "Premium"), with its price and the rules a parent needs to know what a party
/// costs. Its own aggregate, so inquiries (5.3) point at one offering and two offerings are edited without conflict.
/// Archived instead of deleted, because inquiry lines keep pointing at it.
/// </summary>
public sealed class Offering : Entity
{
    public const int MaxCount = 10;
    public const int NameMaxLength = 80;
    public const decimal MaxPrice = 1_000_000m;
    public const decimal MaxExtraChildPrice = 100_000m;
    public const int MaxChildrenLimit = 500;
    public const int MinDurationMinutes = 30;
    public const int MaxDurationMinutes = 720;
    public const int DurationStepMinutes = 15;
    public const int MaxIncludedItems = 15;
    public const int MaxGroupDiscountPercent = 50;

    private readonly List<OfferingIncludedItem> _includedItems = [];
    private readonly List<OfferingVariant> _variants = [];
    private readonly List<OfferingOption> _options = [];

    private Offering()
    {
    }

    public Guid Id { get; private set; }

    public Guid ProviderId { get; private set; }

    /// <summary>The order on the profile, from 0. Archived offerings keep theirs, so active ones may have gaps.</summary>
    public int Position { get; private set; }

    public string Name { get; private set; } = string.Empty;

    public PricingModel PricingModel { get; private set; }

    /// <summary>Whole dinars, per child or for the whole party; on weekdays, or every day without a weekend price.</summary>
    public decimal Price { get; private set; }

    /// <summary>The price on Saturday and Sunday, when set.</summary>
    public decimal? WeekendPrice { get; private set; }

    /// <summary>The fewest children the offering is for; with a per-child price, at least this many are paid.</summary>
    public int MinChildren { get; private set; }

    public int? MaxChildren { get; private set; }

    public int DurationMinutes { get; private set; }

    /// <summary>Flat prices only.</summary>
    public ExtraChildPrice? ExtraChild { get; private set; }

    /// <summary>Per-child prices only.</summary>
    public GroupDiscount? GroupDiscount { get; private set; }

    public IReadOnlyCollection<OfferingIncludedItem> IncludedItems => _includedItems;

    public IReadOnlyCollection<OfferingVariant> Variants => _variants;

    /// <summary>The parent picks one of them when there are any.</summary>
    public IReadOnlyCollection<OfferingOption> Options => _options;

    public DateTime? ArchivedAtUtc { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }

    public DateTime UpdatedAtUtc { get; private set; }

    public bool IsArchived => ArchivedAtUtc is not null;

    /// <summary>Adds an offering after the provider's active ones. Only a venue that isn't waiting for review can add one.</summary>
    public static Result<Offering> Create(
        Provider provider,
        OfferingTerms terms,
        IReadOnlyCollection<Offering> activeOfferings,
        DateTime utcNow)
    {
        ArgumentNullException.ThrowIfNull(provider);
        ArgumentNullException.ThrowIfNull(terms);
        ArgumentNullException.ThrowIfNull(activeOfferings);

        Result editable = CheckEditable(provider);
        if (editable.IsFailure)
        {
            return Result.Failure<Offering>(editable.Error);
        }

        if (activeOfferings.Count >= MaxCount)
        {
            return Result.Failure<Offering>(OfferingErrors.TooMany);
        }

        var offering = new Offering
        {
            Id = Guid.CreateVersion7(),
            ProviderId = provider.Id,
            Position = activeOfferings.Count == 0 ? 0 : activeOfferings.Max(o => o.Position) + 1,
            CreatedAtUtc = utcNow
        };

        Result applied = offering.Apply(terms, utcNow);

        return applied.IsFailure ? Result.Failure<Offering>(applied.Error) : offering;
    }

    /// <summary>
    /// Replaces every field. Variants and options sent with their ID keep it; those without one are new, and those left
    /// out are removed. Included items are updated in place by position.
    /// </summary>
    public Result Change(Provider provider, OfferingTerms terms, DateTime utcNow)
    {
        ArgumentNullException.ThrowIfNull(provider);
        ArgumentNullException.ThrowIfNull(terms);

        if (IsArchived)
        {
            return Result.Failure(OfferingErrors.NotFound);
        }

        Result editable = CheckEditable(provider);

        return editable.IsFailure ? editable : Apply(terms, utcNow);
    }

    /// <summary>Takes the offering off the profile. The row stays for the inquiries that point at it.</summary>
    public Result Archive(Provider provider, DateTime utcNow)
    {
        ArgumentNullException.ThrowIfNull(provider);

        if (IsArchived)
        {
            return Result.Failure(OfferingErrors.NotFound);
        }

        if (provider.Status == ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.InReview);
        }

        ArchivedAtUtc = utcNow;
        UpdatedAtUtc = utcNow;

        return Result.Success();
    }

    /// <summary>
    /// Puts the provider's active offerings in the given order. The order must list each of them exactly once, which
    /// also catches an offering added or archived in the meantime.
    /// </summary>
    public static Result Reorder(
        Provider provider,
        IReadOnlyCollection<Offering> activeOfferings,
        IReadOnlyList<Guid> order,
        DateTime utcNow)
    {
        ArgumentNullException.ThrowIfNull(provider);
        ArgumentNullException.ThrowIfNull(activeOfferings);
        ArgumentNullException.ThrowIfNull(order);

        if (provider.Status == ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.InReview);
        }

        Dictionary<Guid, Offering> byId = activeOfferings.ToDictionary(o => o.Id);
        if (order.Count != byId.Count || order.Distinct().Count() != order.Count || !order.All(byId.ContainsKey))
        {
            return Result.Failure(OfferingErrors.OrderMismatch);
        }

        for (int position = 0; position < order.Count; position++)
        {
            Offering offering = byId[order[position]];
            if (offering.Position != position)
            {
                offering.Position = position;
                offering.UpdatedAtUtc = utcNow;
            }
        }

        return Result.Success();
    }

    private static Result CheckEditable(Provider provider)
    {
        if (provider.Status == ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.InReview);
        }

        return provider.Category == ProviderCategory.Venue ? Result.Success() : Result.Failure(OfferingErrors.NotForCategory);
    }

    private Result Apply(OfferingTerms terms, DateTime utcNow)
    {
        string name = terms.Name?.Trim() ?? string.Empty;
        if (name.Length is 0 or > NameMaxLength)
        {
            return Result.Failure(OfferingErrors.InvalidName);
        }

        if (!Enum.IsDefined(terms.PricingModel))
        {
            return Result.Failure(OfferingErrors.UnknownPricingModel);
        }

        if (!IsWholeInRange(terms.Price, 1, MaxPrice)
            || (terms.WeekendPrice is { } weekendPrice && !IsWholeInRange(weekendPrice, 1, MaxPrice)))
        {
            return Result.Failure(OfferingErrors.InvalidPrice);
        }

        if (terms.MinChildren is < 1 or > MaxChildrenLimit
            || (terms.MaxChildren is { } max && (max < terms.MinChildren || max > MaxChildrenLimit)))
        {
            return Result.Failure(OfferingErrors.InvalidChildRange);
        }

        if (terms.DurationMinutes is < MinDurationMinutes or > MaxDurationMinutes
            || terms.DurationMinutes % DurationStepMinutes != 0)
        {
            return Result.Failure(OfferingErrors.InvalidDuration);
        }

        List<string> includedItems = [];
        if (terms.IncludedItems is null || terms.IncludedItems.Count > MaxIncludedItems)
        {
            return Result.Failure(OfferingErrors.InvalidIncludedItems);
        }

        foreach (string? item in terms.IncludedItems)
        {
            string text = item?.Trim() ?? string.Empty;
            if (text.Length is 0 or > OfferingIncludedItem.TextMaxLength)
            {
                return Result.Failure(OfferingErrors.InvalidIncludedItems);
            }

            includedItems.Add(text);
        }

        if (terms.ExtraChild is { } extraChild
            && (terms.PricingModel != PricingModel.Flat
                || extraChild.IncludedChildren is < 1 or > MaxChildrenLimit
                || !IsWholeInRange(extraChild.PricePerChild, 1, MaxExtraChildPrice)))
        {
            return Result.Failure(OfferingErrors.InvalidExtraChild);
        }

        if (terms.GroupDiscount is { } discount
            && (terms.PricingModel != PricingModel.PerChild
                || discount.FromChildren is < 2 or > MaxChildrenLimit
                || discount.Percent is < 1 or > MaxGroupDiscountPercent))
        {
            return Result.Failure(OfferingErrors.InvalidGroupDiscount);
        }

        Result<List<VariantText>> variants = CheckVariants(terms.Variants);
        if (variants.IsFailure)
        {
            return variants;
        }

        Result<List<OptionText>> options = CheckOptions(terms.Options);
        if (options.IsFailure)
        {
            return options;
        }

        Name = name;
        PricingModel = terms.PricingModel;
        Price = terms.Price;
        WeekendPrice = terms.WeekendPrice;
        MinChildren = terms.MinChildren;
        MaxChildren = terms.MaxChildren;
        DurationMinutes = terms.DurationMinutes;
        ExtraChild = terms.ExtraChild;
        GroupDiscount = terms.GroupDiscount;
        ReplaceIncludedItems(includedItems);
        ReplaceVariants(variants.Value);
        ReplaceOptions(options.Value);
        UpdatedAtUtc = utcNow;

        return Result.Success();
    }

    private Result<List<VariantText>> CheckVariants(IReadOnlyList<VariantText>? variants)
    {
        if (variants is null || variants.Count > OfferingVariant.MaxCount)
        {
            return Result.Failure<List<VariantText>>(OfferingErrors.InvalidVariant);
        }

        List<VariantText> trimmed = [];
        foreach (VariantText? variant in variants)
        {
            string name = variant?.Name?.Trim() ?? string.Empty;
            if (variant is null
                || name.Length is 0 or > OfferingVariant.NameMaxLength
                || variant.Surcharge == 0
                || !IsWholeInRange(Math.Abs(variant.Surcharge), 1, MaxPrice))
            {
                return Result.Failure<List<VariantText>>(OfferingErrors.InvalidVariant);
            }

            if (variant.Id is { } id && (_variants.All(v => v.Id != id) || trimmed.Any(t => t.Id == id)))
            {
                return Result.Failure<List<VariantText>>(OfferingErrors.UnknownVariant);
            }

            trimmed.Add(variant with { Name = name });
        }

        return trimmed;
    }

    private Result<List<OptionText>> CheckOptions(IReadOnlyList<OptionText>? options)
    {
        if (options is null || options.Count > OfferingOption.MaxCount)
        {
            return Result.Failure<List<OptionText>>(OfferingErrors.InvalidOption);
        }

        List<OptionText> trimmed = [];
        foreach (OptionText? option in options)
        {
            string name = option?.Name?.Trim() ?? string.Empty;
            if (option is null
                || name.Length is 0 or > OfferingOption.NameMaxLength
                || trimmed.Any(t => string.Equals(t.Name, name, StringComparison.OrdinalIgnoreCase)))
            {
                return Result.Failure<List<OptionText>>(OfferingErrors.InvalidOption);
            }

            if (option.Id is { } id && (_options.All(o => o.Id != id) || trimmed.Any(t => t.Id == id)))
            {
                return Result.Failure<List<OptionText>>(OfferingErrors.UnknownOption);
            }

            trimmed.Add(option with { Name = name });
        }

        return trimmed;
    }

    private void ReplaceIncludedItems(List<string> items)
    {
        _includedItems.RemoveAll(i => i.Position >= items.Count);
        for (int position = 0; position < items.Count; position++)
        {
            OfferingIncludedItem? existing = _includedItems.Find(i => i.Position == position);
            if (existing is null)
            {
                _includedItems.Add(OfferingIncludedItem.Create(Id, position, items[position]));
            }
            else if (existing.Text != items[position])
            {
                existing.Change(items[position]);
            }
        }

        _includedItems.Sort((a, b) => a.Position.CompareTo(b.Position));
    }

    private void ReplaceVariants(List<VariantText> variants)
    {
        _variants.RemoveAll(v => variants.All(t => t.Id != v.Id));
        for (int position = 0; position < variants.Count; position++)
        {
            VariantText text = variants[position];
            OfferingVariant? existing = text.Id is { } id ? _variants.Find(v => v.Id == id) : null;
            if (existing is null)
            {
                _variants.Add(OfferingVariant.Create(Id, position, text.Name, text.Surcharge));
            }
            else
            {
                existing.Change(position, text.Name, text.Surcharge);
            }
        }

        _variants.Sort((a, b) => a.Position.CompareTo(b.Position));
    }

    private void ReplaceOptions(List<OptionText> options)
    {
        _options.RemoveAll(o => options.All(t => t.Id != o.Id));
        for (int position = 0; position < options.Count; position++)
        {
            OptionText text = options[position];
            OfferingOption? existing = text.Id is { } id ? _options.Find(o => o.Id == id) : null;
            if (existing is null)
            {
                _options.Add(OfferingOption.Create(Id, position, text.Name));
            }
            else
            {
                existing.Change(position, text.Name);
            }
        }

        _options.Sort((a, b) => a.Position.CompareTo(b.Position));
    }

    private static bool IsWholeInRange(decimal value, decimal min, decimal max) =>
        value >= min && value <= max && decimal.Truncate(value) == value;
}
