using FluentValidation;

namespace KidsPartyVenue.Application.Providers.UpdateVenueAnswers;

/// <summary>
/// The answers and questions are checked by <see cref="Domain.Venues.VenueAnswers.Create"/> and
/// <see cref="Domain.Providers.Provider.ChangeVenueAnswers"/>, so their error codes reach the client.
/// </summary>
internal sealed class UpdateVenueAnswersCommandValidator : AbstractValidator<UpdateVenueAnswersCommand>
{
    public UpdateVenueAnswersCommandValidator()
    {
        RuleFor(c => c.ProviderId)
            .NotEmpty();

        RuleFor(c => c.Questions)
            .NotNull();

        RuleForEach(c => c.Questions)
            .NotNull();
    }
}
