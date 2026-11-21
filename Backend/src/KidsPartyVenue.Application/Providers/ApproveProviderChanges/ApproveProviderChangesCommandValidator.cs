using FluentValidation;

namespace KidsPartyVenue.Application.Providers.ApproveProviderChanges;

internal sealed class ApproveProviderChangesCommandValidator : AbstractValidator<ApproveProviderChangesCommand>
{
    public ApproveProviderChangesCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();
    }
}
