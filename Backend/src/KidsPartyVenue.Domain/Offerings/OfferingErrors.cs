namespace KidsPartyVenue.Domain.Offerings;

public static class OfferingErrors
{
    public static readonly Error NotFound = Error.NotFound("Offerings.NotFound", "Offering is not found");
    public static readonly Error ConcurrencyConflict = Error.Conflict("Offerings.ConcurrencyConflict", "The offering was changed by someone else; load it again and repeat the change");
    public static readonly Error NotForCategory = Error.Validation("Offerings.NotForCategory", "Only venues have offerings");
    public static readonly Error TooMany = Error.Conflict("Offerings.TooMany", $"A provider can have at most {Offering.MaxCount} offerings");
    public static readonly Error OrderMismatch = Error.Conflict("Offerings.OrderMismatch", "The order must list every active offering of the provider once; load them again");
    public static readonly Error InvalidName = Error.Validation("Offerings.InvalidName", $"Name is required and can't be longer than {Offering.NameMaxLength} characters");
    public static readonly Error UnknownPricingModel = Error.Validation("Offerings.UnknownPricingModel", "Pricing model is not supported");
    public static readonly Error InvalidPrice = Error.Validation("Offerings.InvalidPrice", $"Prices must be whole dinars from 1 to {Offering.MaxPrice:0}");
    public static readonly Error InvalidChildRange = Error.Validation("Offerings.InvalidChildRange", $"The minimum number of children must be from 1 to {Offering.MaxChildrenLimit}, and the maximum from the minimum to {Offering.MaxChildrenLimit}");
    public static readonly Error InvalidDuration = Error.Validation("Offerings.InvalidDuration", $"Duration must be from {Offering.MinDurationMinutes} to {Offering.MaxDurationMinutes} minutes, in steps of {Offering.DurationStepMinutes}");
    public static readonly Error InvalidIncludedItems = Error.Validation("Offerings.InvalidIncludedItems", $"At most {Offering.MaxIncludedItems} included items, each of 1 to {OfferingIncludedItem.TextMaxLength} characters");
    public static readonly Error InvalidExtraChild = Error.Validation("Offerings.InvalidExtraChild", $"The price for each child over the included number is for a flat price only: from 1 to {Offering.MaxChildrenLimit} included children and a whole price from 1 to {Offering.MaxExtraChildPrice:0}");
    public static readonly Error InvalidGroupDiscount = Error.Validation("Offerings.InvalidGroupDiscount", $"A group discount is for a per-child price only: from 2 to {Offering.MaxChildrenLimit} children and a whole percent from 1 to {Offering.MaxGroupDiscountPercent}");
    public static readonly Error InvalidVariant = Error.Validation("Offerings.InvalidVariant", $"At most {OfferingVariant.MaxCount} variants, each with a name of 1 to {OfferingVariant.NameMaxLength} characters and a whole surcharge other than 0, at most {Offering.MaxPrice:0} either way");
    public static readonly Error InvalidOption = Error.Validation("Offerings.InvalidOption", $"At most {OfferingOption.MaxCount} options with different names of 1 to {OfferingOption.NameMaxLength} characters");
    public static readonly Error UnknownVariant = Error.Validation("Offerings.UnknownVariant", "A variant ID is not one of this offering's variants");
    public static readonly Error UnknownOption = Error.Validation("Offerings.UnknownOption", "An option ID is not one of this offering's options");
}
