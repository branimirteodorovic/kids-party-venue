using FluentValidation;

namespace KidsPartyVenue.Application.Invitations.ClaimProvider;

internal sealed class ClaimProviderCommandValidator : AbstractValidator<ClaimProviderCommand>
{
    public ClaimProviderCommandValidator()
    {
        RuleFor(c => c.Token)
            .NotEmpty();
    }
}
