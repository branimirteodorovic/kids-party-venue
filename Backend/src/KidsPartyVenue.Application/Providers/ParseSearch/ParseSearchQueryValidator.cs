using FluentValidation;

namespace KidsPartyVenue.Application.Providers.ParseSearch;

internal sealed class ParseSearchQueryValidator : AbstractValidator<ParseSearchQuery>
{
    public ParseSearchQueryValidator()
    {
        RuleFor(q => q.City).NotEmpty().Must(HaveNoNul).WithMessage(HasNul);
        RuleFor(q => q.Category).IsInEnum();
        RuleFor(q => q.Text)
            .NotEmpty()
            .MaximumLength(ParseSearchQuery.MaxTextLength)
            .Must(HaveNoNul).WithMessage(HasNul);
    }

    private const string HasNul = "{PropertyName} can't contain a NUL character";

    private static bool HaveNoNul(string? value) => value is null || !value.Contains('\0');
}
