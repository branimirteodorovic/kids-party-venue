using FluentValidation;

namespace KidsPartyVenue.Application.Invitations.RevokeInvitation;

internal sealed class RevokeInvitationCommandValidator : AbstractValidator<RevokeInvitationCommand>
{
    public RevokeInvitationCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();

        RuleFor(c => c.InvitationId)
            .NotEmpty();
    }
}
