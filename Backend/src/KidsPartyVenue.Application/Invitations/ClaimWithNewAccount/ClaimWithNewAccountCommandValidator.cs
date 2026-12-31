using FluentValidation;
using KidsPartyVenue.Domain.Users;

namespace KidsPartyVenue.Application.Invitations.ClaimWithNewAccount;

internal sealed class ClaimWithNewAccountCommandValidator : AbstractValidator<ClaimWithNewAccountCommand>
{
    public ClaimWithNewAccountCommandValidator()
    {
        RuleFor(c => c.Token)
            .NotEmpty();

        RuleFor(c => c.FullName)
            .NotEmpty()
            .MaximumLength(UserProfile.FullNameMaxLength);

        RuleFor(c => c.Password)
            .NotEmpty()
            .MinimumLength(8);

        // Whether it's needed depends on the invitation, so the handler checks that; a blank one counts as missing
        RuleFor(c => c.Email)
            .EmailAddress()
            .MaximumLength(256)
            .When(c => !string.IsNullOrWhiteSpace(c.Email));

        RuleFor(c => c.PreferredLanguage)
            .IsInEnum();
    }
}
