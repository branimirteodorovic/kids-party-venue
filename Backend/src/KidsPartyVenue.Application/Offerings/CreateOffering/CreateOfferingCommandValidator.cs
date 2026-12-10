using FluentValidation;

namespace KidsPartyVenue.Application.Offerings.CreateOffering;

internal sealed class CreateOfferingCommandValidator : AbstractValidator<CreateOfferingCommand>
{
    public CreateOfferingCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();

        RuleFor(c => c.Terms)
            .NotNull()
            .SetValidator(new OfferingTermsValidator());
    }
}
