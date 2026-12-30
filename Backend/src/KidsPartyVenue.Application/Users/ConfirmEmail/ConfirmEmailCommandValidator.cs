using FluentValidation;

namespace KidsPartyVenue.Application.Users.ConfirmEmail;

internal sealed class ConfirmEmailCommandValidator : AbstractValidator<ConfirmEmailCommand>
{
    public ConfirmEmailCommandValidator()
    {
        RuleFor(c => c.UserId)
            .NotEmpty();

        // Real tokens have about 300 characters
        RuleFor(c => c.Token)
            .NotEmpty()
            .MaximumLength(2000);
    }
}
