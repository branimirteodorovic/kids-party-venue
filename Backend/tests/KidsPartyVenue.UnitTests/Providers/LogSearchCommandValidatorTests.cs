using AwesomeAssertions;
using FluentValidation.Results;
using KidsPartyVenue.Application.Providers.LogSearch;
using KidsPartyVenue.Application.Providers.SearchProviders;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class LogSearchCommandValidatorTests
{
    private static readonly SearchProvidersQuery Search = new("novi-sad", ProviderCategory.Venue);
    private static readonly LogSearchCommand Valid = new(Guid.CreateVersion7(), Search, false, Language.Sr, 0);

    private readonly LogSearchCommandValidator _validator = new();

    public static TheoryData<LogSearchCommand> ValidCommands => new()
    {
        Valid,
        Valid with { HasText = true, Language = Language.Ru, ResultCount = int.MaxValue },
        Valid with
        {
            Search = Search with
            {
                Children = 500,
                PricePerChildFrom = SearchLogEntry.MaxAmount,
                PricePerChildTo = SearchLogEntry.MaxAmount,
                Budget = SearchLogEntry.MaxAmount
            }
        }
    };

    // The search's own rules are covered by SearchProvidersQueryValidatorTests; a few show that they apply here
    public static TheoryData<LogSearchCommand, string> InvalidCommands => new()
    {
        { Valid with { SearchId = Guid.Empty }, "SearchId" },
        { Valid with { Language = (Language)99 }, "Language" },
        { Valid with { ResultCount = -1 }, "ResultCount" },
        { Valid with { Search = Search with { City = "" } }, "Search.City" },
        { Valid with { Search = Search with { Children = 0 } }, "Search.Children" },
        { Valid with { Search = Search with { Budget = 20_000 } }, "Search.Children" },
        { Valid with { Search = Search with { Children = 20, PricePerChildFrom = SearchLogEntry.MaxAmount + 1 } }, "Search.PricePerChildFrom" },
        { Valid with { Search = Search with { Children = 20, PricePerChildTo = SearchLogEntry.MaxAmount + 1 } }, "Search.PricePerChildTo" },
        { Valid with { Search = Search with { Children = 20, Budget = SearchLogEntry.MaxAmount + 1 } }, "Search.Budget" }
    };

    [Theory]
    [MemberData(nameof(ValidCommands))]
    public void Validate_ShouldPass_WhenEveryValueIsWithinItsLimits(LogSearchCommand command)
    {
        // Act
        ValidationResult result = _validator.Validate(command);

        // Assert
        result.Errors.Should().BeEmpty();
    }

    [Theory]
    [MemberData(nameof(InvalidCommands))]
    public void Validate_ShouldFail_WhenAValueIsPastItsLimit(LogSearchCommand command, string property)
    {
        // Act
        ValidationResult result = _validator.Validate(command);

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(property);
    }
}
