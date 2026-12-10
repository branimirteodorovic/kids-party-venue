using FluentValidation;

namespace KidsPartyVenue.Application.Providers.BlockProvider;

/// <summary>The reason is checked by <see cref="Domain.Providers.Provider"/>, so its error codes reach the client.</summary>
internal sealed class BlockProviderCommandValidator : AbstractValidator<BlockProviderCommand>
{
    public BlockProviderCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();
    }
}
