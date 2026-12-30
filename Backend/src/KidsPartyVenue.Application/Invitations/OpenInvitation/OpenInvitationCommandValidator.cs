using FluentValidation;

namespace KidsPartyVenue.Application.Invitations.OpenInvitation;

internal sealed class OpenInvitationCommandValidator : AbstractValidator<OpenInvitationCommand>
{
    public OpenInvitationCommandValidator()
    {
        RuleFor(c => c.Token)
            .NotEmpty();
    }
}
