using FluentValidation;

namespace KidsPartyVenue.Application.Offerings.ReorderOfferings;

/// <summary>Whether the IDs match the active offerings is checked by the domain, which returns a conflict.</summary>
internal sealed class ReorderOfferingsCommandValidator : AbstractValidator<ReorderOfferingsCommand>
{
    public ReorderOfferingsCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();

        RuleFor(c => c.OfferingIds)
            .NotNull();
    }
}
