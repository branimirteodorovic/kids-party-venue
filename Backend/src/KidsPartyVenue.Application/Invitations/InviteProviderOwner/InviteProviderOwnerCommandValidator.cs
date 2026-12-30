using FluentValidation;
using KidsPartyVenue.Domain.Invitations;

namespace KidsPartyVenue.Application.Invitations.InviteProviderOwner;

internal sealed class InviteProviderOwnerCommandValidator : AbstractValidator<InviteProviderOwnerCommand>
{
    public InviteProviderOwnerCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();

        // Only a missing address means "by hand"; an empty one is a mistake
        RuleFor(c => c.Email)
            .EmailAddress()
            .MaximumLength(ProviderInvitation.EmailMaxLength);

        RuleFor(c => c.Language)
            .IsInEnum();
    }
}
