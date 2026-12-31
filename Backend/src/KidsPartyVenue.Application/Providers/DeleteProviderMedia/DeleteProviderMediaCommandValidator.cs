using FluentValidation;

namespace KidsPartyVenue.Application.Providers.DeleteProviderMedia;

internal sealed class DeleteProviderMediaCommandValidator : AbstractValidator<DeleteProviderMediaCommand>
{
    public DeleteProviderMediaCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();

        RuleFor(c => c.MediaId)
            .NotEmpty();
    }
}
