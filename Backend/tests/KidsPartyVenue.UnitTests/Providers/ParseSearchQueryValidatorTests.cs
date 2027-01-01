using AwesomeAssertions;
using FluentValidation.Results;
using KidsPartyVenue.Application.Providers.ParseSearch;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class ParseSearchQueryValidatorTests
{
    private static readonly ParseSearchQuery Valid = new("novi-sad", ProviderCategory.Venue, "15 dece, Liman");

    private readonly ParseSearchQueryValidator _validator = new();

    public static TheoryData<ParseSearchQuery, string> InvalidQueries => new()
    {
        { Valid with { City = "" }, nameof(ParseSearchQuery.City) },
        { Valid with { City = "novi\0sad" }, nameof(ParseSearchQuery.City) },
        { Valid with { Category = (ProviderCategory)99 }, nameof(ParseSearchQuery.Category) },
        { Valid with { Text = null! }, nameof(ParseSearchQuery.Text) },
        { Valid with { Text = "" }, nameof(ParseSearchQuery.Text) },
        { Valid with { Text = " \n " }, nameof(ParseSearchQuery.Text) },
        { Valid with { Text = new string('a', 301) }, nameof(ParseSearchQuery.Text) },
        { Valid with { Text = "15\0dece" }, nameof(ParseSearchQuery.Text) }
    };

    [Theory]
    [InlineData(1)]
    [InlineData(300)]
    public void Validate_ShouldPass_WhenTextFits(int length)
    {
        // Act
        ValidationResult result = _validator.Validate(Valid with { Text = new string('a', length) });

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Theory]
    [MemberData(nameof(InvalidQueries))]
    public void Validate_ShouldFail_WhenValueIsInvalid(ParseSearchQuery query, string property)
    {
        // Act
        ValidationResult result = _validator.Validate(query);

        // Assert
        result.Errors.Should().NotBeEmpty().And.OnlyContain(e => e.PropertyName == property);
    }

    [Fact]
    public void ToString_ShouldNotShowTheText()
    {
        // Assert
        Valid.ToString().Should().NotContain("dece");
    }
}
