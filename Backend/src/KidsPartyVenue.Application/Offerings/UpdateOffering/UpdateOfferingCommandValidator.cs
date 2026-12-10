using FluentValidation;

namespace KidsPartyVenue.Application.Offerings.UpdateOffering;

internal sealed class UpdateOfferingCommandValidator : AbstractValidator<UpdateOfferingCommand>
{
    public UpdateOfferingCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();

        RuleFor(c => c.OfferingId)
            .NotEmpty();

        RuleFor(c => c.Terms)
            .NotNull()
            .SetValidator(new OfferingTermsValidator());
    }
}
