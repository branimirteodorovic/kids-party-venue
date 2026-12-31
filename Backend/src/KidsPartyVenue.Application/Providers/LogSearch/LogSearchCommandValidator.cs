using FluentValidation;
using KidsPartyVenue.Application.Providers.SearchProviders;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.LogSearch;

internal sealed class LogSearchCommandValidator : AbstractValidator<LogSearchCommand>
{
    public LogSearchCommandValidator()
    {
        RuleFor(c => c.SearchId).NotEmpty();
        RuleFor(c => c.Search).SetValidator(new SearchProvidersQueryValidator());
        // The search only compares amounts, but an entry stores them
        RuleFor(c => c.Search.PricePerChildFrom).LessThanOrEqualTo(SearchLogEntry.MaxAmount);
        RuleFor(c => c.Search.PricePerChildTo).LessThanOrEqualTo(SearchLogEntry.MaxAmount);
        RuleFor(c => c.Search.Budget).LessThanOrEqualTo(SearchLogEntry.MaxAmount);
        RuleFor(c => c.Language).IsInEnum();
        RuleFor(c => c.ResultCount).GreaterThanOrEqualTo(0);
    }
}
