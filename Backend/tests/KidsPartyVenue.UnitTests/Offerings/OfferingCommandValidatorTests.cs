using AwesomeAssertions;
using FluentValidation.Results;
using KidsPartyVenue.Application.Offerings.ArchiveOffering;
using KidsPartyVenue.Application.Offerings.CreateOffering;
using KidsPartyVenue.Application.Offerings.ReorderOfferings;
using KidsPartyVenue.Application.Offerings.UpdateOffering;
using KidsPartyVenue.Domain.Offerings;

namespace KidsPartyVenue.UnitTests.Offerings;

public sealed class OfferingCommandValidatorTests
{
    private static readonly Guid ProviderId = Guid.CreateVersion7();
    private static readonly Guid OfferingId = Guid.CreateVersion7();

    [Fact]
    public void Create_ShouldPass_WhenTermsAreSet()
    {
        // Act
        ValidationResult result = new CreateOfferingCommandValidator().Validate(new CreateOfferingCommand(ProviderId, Terms()));

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Fact]
    public void Create_ShouldFail_WhenProviderIdIsEmpty()
    {
        // Act
        ValidationResult result = new CreateOfferingCommandValidator().Validate(new CreateOfferingCommand(Guid.Empty, Terms()));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(CreateOfferingCommand.ProviderId));
    }

    [Fact]
    public void Create_ShouldFail_WhenTermsAreNull()
    {
        // Act
        ValidationResult result = new CreateOfferingCommandValidator().Validate(new CreateOfferingCommand(ProviderId, null!));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(CreateOfferingCommand.Terms));
    }

    public static TheoryData<OfferingTerms, string> TermsWithNulls() => new()
    {
        { Terms() with { IncludedItems = null! }, nameof(OfferingTerms.IncludedItems) },
        { Terms() with { IncludedItems = [null!] }, nameof(OfferingTerms.IncludedItems) },
        { Terms() with { Variants = null! }, nameof(OfferingTerms.Variants) },
        { Terms() with { Variants = [null!] }, nameof(OfferingTerms.Variants) },
        { Terms() with { Options = null! }, nameof(OfferingTerms.Options) },
        { Terms() with { Options = [null!] }, nameof(OfferingTerms.Options) }
    };

    [Theory]
    [MemberData(nameof(TermsWithNulls))]
    public void Update_ShouldFail_WhenAListOrItemIsNull(OfferingTerms terms, string property)
    {
        // Act
        ValidationResult result = new UpdateOfferingCommandValidator().Validate(new UpdateOfferingCommand(ProviderId, OfferingId, terms, 1));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().StartWith($"{nameof(UpdateOfferingCommand.Terms)}.{property}");
    }

    [Fact]
    public void Update_ShouldFail_WhenOfferingIdIsEmpty()
    {
        // Act
        ValidationResult result = new UpdateOfferingCommandValidator().Validate(new UpdateOfferingCommand(ProviderId, Guid.Empty, Terms(), 1));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(UpdateOfferingCommand.OfferingId));
    }

    [Fact]
    public void Archive_ShouldFail_WhenIdsAreEmpty()
    {
        // Act
        ValidationResult result = new ArchiveOfferingCommandValidator().Validate(new ArchiveOfferingCommand(Guid.Empty, Guid.Empty, 1));

        // Assert
        result.Errors.Select(e => e.PropertyName).Should().BeEquivalentTo(
            nameof(ArchiveOfferingCommand.ProviderId), nameof(ArchiveOfferingCommand.OfferingId));
    }

    [Fact]
    public void Reorder_ShouldPass_WhenListIsEmpty()
    {
        // Act: whether it matches the active offerings is the domain's check
        ValidationResult result = new ReorderOfferingsCommandValidator().Validate(new ReorderOfferingsCommand(ProviderId, []));

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Fact]
    public void Reorder_ShouldFail_WhenListIsNull()
    {
        // Act
        ValidationResult result = new ReorderOfferingsCommandValidator().Validate(new ReorderOfferingsCommand(ProviderId, null!));

        // Assert
        result.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(nameof(ReorderOfferingsCommand.OfferingIds));
    }

    private static OfferingTerms Terms() =>
        new("Osnovni", PricingModel.PerChild, 1_200m, null, 10, null, 120, [], null, null, [], []);
}
