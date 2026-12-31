using FluentValidation;

namespace KidsPartyVenue.Application.Providers.UpdateProviderMedia;

/// <summary>The list is checked by <see cref="Domain.Providers.Provider.ChangeMedia"/>, so its error codes reach the client.</summary>
internal sealed class UpdateProviderMediaCommandValidator : AbstractValidator<UpdateProviderMediaCommand>
{
    public UpdateProviderMediaCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();

        RuleFor(c => c.Media)
            .NotNull();

        RuleForEach(c => c.Media)
            .NotNull();
    }
}
