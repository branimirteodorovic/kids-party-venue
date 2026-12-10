using FluentValidation;

namespace KidsPartyVenue.Application.Providers.HideProvider;

/// <summary>The reason is checked by <see cref="Domain.Providers.Provider"/>, so its error codes reach the client.</summary>
internal sealed class HideProviderCommandValidator : AbstractValidator<HideProviderCommand>
{
    public HideProviderCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();
    }
}
