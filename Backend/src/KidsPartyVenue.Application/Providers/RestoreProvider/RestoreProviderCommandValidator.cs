using FluentValidation;

namespace KidsPartyVenue.Application.Providers.RestoreProvider;

internal sealed class RestoreProviderCommandValidator : AbstractValidator<RestoreProviderCommand>
{
    public RestoreProviderCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();
    }
}
