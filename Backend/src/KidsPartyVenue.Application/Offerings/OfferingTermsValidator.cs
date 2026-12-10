using FluentValidation;
using KidsPartyVenue.Domain.Offerings;

namespace KidsPartyVenue.Application.Offerings;

/// <summary>
/// Only the shape: the values are checked by <see cref="Offering"/>, so its error codes reach the client. A null list or
/// item would otherwise reach the domain as a missing value.
/// </summary>
internal sealed class OfferingTermsValidator : AbstractValidator<OfferingTerms>
{
    public OfferingTermsValidator()
    {
        RuleFor(t => t.IncludedItems).NotNull();
        RuleForEach(t => t.IncludedItems).NotNull();

        RuleFor(t => t.Variants).NotNull();
        RuleForEach(t => t.Variants).NotNull();

        RuleFor(t => t.Options).NotNull();
        RuleForEach(t => t.Options).NotNull();
    }
}
