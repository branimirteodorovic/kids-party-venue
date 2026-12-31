using FluentValidation;
using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.Application.Providers.SearchProviders;

internal sealed class SearchProvidersQueryValidator : AbstractValidator<SearchProvidersQuery>
{
    public SearchProvidersQueryValidator()
    {
        RuleFor(q => q.City).NotEmpty().Must(HaveNoNul).WithMessage(HasNul);
        RuleFor(q => q.Category).IsInEnum();
        RuleFor(q => q.Text)
            .MaximumLength(SearchProvidersQuery.MaxTextLength)
            .Must(HaveNoNul).WithMessage(HasNul);
        RuleFor(q => q.Children).InclusiveBetween(1, VenueDetails.GuestLimit);
        RuleFor(q => q.Adults).InclusiveBetween(1, VenueDetails.GuestLimit);
        RuleForEach(q => q.Ages).IsInEnum();
        RuleFor(q => q.Districts).Must(BeShort).WithMessage(TooLong);
        RuleForEach(q => q.Districts).Must(HaveNoNul).WithMessage(HasNul);
        RuleFor(q => q.Amenities).Must(BeShort).WithMessage(TooLong);
        RuleForEach(q => q.Amenities).Must(HaveNoNul).WithMessage(HasNul);

        RuleFor(q => q.PricePerChildFrom).Must(BeWholeDinars).WithMessage(NotWholeDinars);
        RuleFor(q => q.PricePerChildTo).Must(BeWholeDinars).WithMessage(NotWholeDinars);
        RuleFor(q => q.Budget).Must(BeWholeDinars).WithMessage(NotWholeDinars);
        RuleFor(q => q.PricePerChildTo)
            .GreaterThanOrEqualTo(q => q.PricePerChildFrom)
            .When(q => q.PricePerChildFrom is not null && q.PricePerChildTo is not null);

        RuleFor(q => q.Sort).IsInEnum();
        RuleFor(q => q.Page).GreaterThanOrEqualTo(1);
        RuleFor(q => q.PageSize).InclusiveBetween(1, SearchProvidersQuery.MaxPageSize);

        // A flat price per child, and every total, depends on how many children come
        RuleFor(q => q.Children)
            .NotNull()
            .When(q => q.HasPriceFilter || q.Sort == ProviderSort.Price)
            .WithMessage("The number of children is required to filter or sort by price");
    }

    private const string HasNul = "{PropertyName} can't contain a NUL character";
    private const string NotWholeDinars = "{PropertyName} must be a whole number of dinars, at least 1";

    private static readonly string TooLong = $"{{PropertyName}} can have at most {SearchProvidersQuery.MaxListLength} values";

    // Postgres doesn't accept it, so the query would fail
    private static bool HaveNoNul(string? value) => value is null || !value.Contains('\0');

    private static bool BeShort(IReadOnlyList<string> values) => values.Count <= SearchProvidersQuery.MaxListLength;

    private static bool BeWholeDinars(decimal? amount) =>
        amount is null || (amount >= 1 && decimal.Truncate(amount.Value) == amount);
}
