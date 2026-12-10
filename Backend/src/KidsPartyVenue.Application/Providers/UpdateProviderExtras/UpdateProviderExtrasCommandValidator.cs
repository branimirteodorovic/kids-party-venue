using FluentValidation;

namespace KidsPartyVenue.Application.Providers.UpdateProviderExtras;

/// <summary>The extras are checked by <see cref="Domain.Providers.Provider.ChangeExtras"/>, so its error codes reach the client.</summary>
internal sealed class UpdateProviderExtrasCommandValidator : AbstractValidator<UpdateProviderExtrasCommand>
{
    public UpdateProviderExtrasCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();

        RuleFor(c => c.Extras)
            .NotNull();

        RuleForEach(c => c.Extras)
            .NotNull();
    }
}
