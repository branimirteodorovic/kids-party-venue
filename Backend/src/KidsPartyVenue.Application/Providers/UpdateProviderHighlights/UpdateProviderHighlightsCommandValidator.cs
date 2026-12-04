using FluentValidation;

namespace KidsPartyVenue.Application.Providers.UpdateProviderHighlights;

/// <summary>The highlights are checked by <see cref="Domain.Providers.Provider.ChangeHighlights"/>, so its error codes reach the client.</summary>
internal sealed class UpdateProviderHighlightsCommandValidator : AbstractValidator<UpdateProviderHighlightsCommand>
{
    public UpdateProviderHighlightsCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();

        RuleFor(c => c.Highlights)
            .NotNull();

        RuleForEach(c => c.Highlights)
            .NotNull();
    }
}
