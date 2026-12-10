using FluentValidation;

namespace KidsPartyVenue.Application.Offerings.ArchiveOffering;

internal sealed class ArchiveOfferingCommandValidator : AbstractValidator<ArchiveOfferingCommand>
{
    public ArchiveOfferingCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();

        RuleFor(c => c.OfferingId)
            .NotEmpty();
    }
}
