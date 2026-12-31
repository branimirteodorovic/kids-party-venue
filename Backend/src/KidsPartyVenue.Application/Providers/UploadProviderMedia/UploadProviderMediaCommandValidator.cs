using FluentValidation;

namespace KidsPartyVenue.Application.Providers.UploadProviderMedia;

/// <summary>The photo itself is checked by the image processor, so its error codes reach the client.</summary>
internal sealed class UploadProviderMediaCommandValidator : AbstractValidator<UploadProviderMediaCommand>
{
    public UploadProviderMediaCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();

        RuleFor(c => c.Photo)
            .NotNull();
    }
}
