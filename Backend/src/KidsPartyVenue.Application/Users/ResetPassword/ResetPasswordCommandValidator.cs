using FluentValidation;

namespace KidsPartyVenue.Application.Users.ResetPassword;

internal sealed class ResetPasswordCommandValidator : AbstractValidator<ResetPasswordCommand>
{
    public ResetPasswordCommandValidator()
    {
        RuleFor(c => c.UserId)
            .NotEmpty();

        // Real tokens have about 300 characters
        RuleFor(c => c.Token)
            .NotEmpty()
            .MaximumLength(2000);

        RuleFor(c => c.Password)
            .NotEmpty()
            .MinimumLength(8);
    }
}
