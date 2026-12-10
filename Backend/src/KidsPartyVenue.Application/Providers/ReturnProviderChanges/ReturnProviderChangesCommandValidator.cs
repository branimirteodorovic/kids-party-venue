using FluentValidation;

namespace KidsPartyVenue.Application.Providers.ReturnProviderChanges;

/// <summary>The comment is checked by <see cref="Domain.Providers.Provider"/>, so its error codes reach the client.</summary>
internal sealed class ReturnProviderChangesCommandValidator : AbstractValidator<ReturnProviderChangesCommand>
{
    public ReturnProviderChangesCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();
    }
}
