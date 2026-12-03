using AwesomeAssertions;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.UnitTests.Venues;

public sealed class VenueAnswersTests
{
    [Fact]
    public void Create_ShouldReturnAnswers_WhenInputIsValid()
    {
        // Act
        Result<VenueAnswers> result = VenueAnswers.Create(
            BringOwnRule.WithFee, 500, BringOwnRule.WithFee, 300, PartyPrivacy.Shared, " Javite nam ",
            cardPayment: false, "Doplata 700 din", BringOwnRule.NotAllowed);

        // Assert
        result.IsSuccess.Should().BeTrue();
        result.Value.OwnCake.Should().Be(BringOwnRule.WithFee);
        result.Value.OwnCakeFee.Should().Be(500);
        result.Value.OwnFoodAndDrinks.Should().Be(BringOwnRule.WithFee);
        result.Value.OwnFoodAndDrinksFee.Should().Be(300);
        result.Value.Party.Should().Be(PartyPrivacy.Shared);
        result.Value.Allergies.Should().Be("Javite nam");
        result.Value.CardPayment.Should().BeFalse();
        result.Value.ExtraChildren.Should().Be("Doplata 700 din");
        result.Value.OwnAnimator.Should().Be(BringOwnRule.NotAllowed);
        result.Value.IsEmpty.Should().BeFalse();
    }

    [Fact]
    public void Create_ShouldBeEmpty_WhenNothingIsAnsweredAndTextsAreBlank()
    {
        // Act
        Result<VenueAnswers> result = VenueAnswers.Create(null, null, null, null, null, "  ", null, "", null);

        // Assert
        result.IsSuccess.Should().BeTrue();
        result.Value.Allergies.Should().BeNull();
        result.Value.ExtraChildren.Should().BeNull();
        result.Value.IsEmpty.Should().BeTrue();
    }

    [Theory]
    [InlineData(BringOwnRule.Free)]
    [InlineData(BringOwnRule.NotAllowed)]
    [InlineData(BringOwnRule.WithFee)]
    public void Create_ShouldAcceptAnAnimatorAnswer_WithoutAFee(BringOwnRule ownAnimator)
    {
        // Act
        Result<VenueAnswers> result = Create(ownAnimator: ownAnimator);

        // Assert
        result.IsSuccess.Should().BeTrue();
        result.Value.IsEmpty.Should().BeFalse();
    }

    [Fact]
    public void Create_ShouldAcceptFoodWithFee_WhenTheFeeIsByArrangement()
    {
        // Act
        Result<VenueAnswers> result = Create(ownFoodAndDrinks: BringOwnRule.WithFee, ownFoodAndDrinksFee: null);

        // Assert
        result.IsSuccess.Should().BeTrue();
        result.Value.OwnFoodAndDrinksFee.Should().BeNull();
    }

    [Fact]
    public void Create_ShouldFail_WhenCakeWithFeeHasNoFee()
    {
        // Act
        Result<VenueAnswers> result = Create(ownCake: BringOwnRule.WithFee, ownCakeFee: null);

        // Assert
        result.Error.Should().Be(VenueAnswersErrors.CakeFeeRequired);
    }

    [Theory]
    [InlineData(BringOwnRule.Free, null)]
    [InlineData(BringOwnRule.NotAllowed, null)]
    [InlineData(null, null)]
    [InlineData(BringOwnRule.WithFee, BringOwnRule.Free)]
    [InlineData(BringOwnRule.WithFee, null)]
    public void Create_ShouldFail_WhenAFeeIsGivenWithoutWithFee(BringOwnRule? ownCake, BringOwnRule? ownFoodAndDrinks)
    {
        // Act: a cake fee where the cake isn't WithFee, or else a food fee where the food isn't
        Result<VenueAnswers> result = ownCake == BringOwnRule.WithFee
            ? Create(ownCake: ownCake, ownCakeFee: 500, ownFoodAndDrinks: ownFoodAndDrinks, ownFoodAndDrinksFee: 300)
            : Create(ownCake: ownCake, ownCakeFee: 500);

        // Assert
        result.Error.Should().Be(VenueAnswersErrors.FeeNotAllowed);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(VenueAnswers.FeeLimit)]
    public void Create_ShouldAcceptFees_AtTheirLimits(int fee)
    {
        // Act
        Result<VenueAnswers> result = Create(
            ownCake: BringOwnRule.WithFee, ownCakeFee: fee, ownFoodAndDrinks: BringOwnRule.WithFee, ownFoodAndDrinksFee: fee);

        // Assert
        result.IsSuccess.Should().BeTrue();
    }

    [Theory]
    [InlineData(0, 300)]
    [InlineData(VenueAnswers.FeeLimit + 1, 300)]
    [InlineData(500, 0)]
    [InlineData(500, VenueAnswers.FeeLimit + 1)]
    public void Create_ShouldFail_WhenAFeeIsOutOfRange(int cakeFee, int foodFee)
    {
        // Act
        Result<VenueAnswers> result = Create(
            ownCake: BringOwnRule.WithFee, ownCakeFee: cakeFee, ownFoodAndDrinks: BringOwnRule.WithFee, ownFoodAndDrinksFee: foodFee);

        // Assert
        result.Error.Should().Be(VenueAnswersErrors.InvalidFee);
    }

    [Fact]
    public void Create_ShouldAcceptTexts_AtTheirMaxLength()
    {
        // Act
        Result<VenueAnswers> result = Create(
            allergies: new string('a', VenueAnswers.TextMaxLength), extraChildren: new string('b', VenueAnswers.TextMaxLength));

        // Assert
        result.IsSuccess.Should().BeTrue();
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void Create_ShouldFail_WhenATextIsTooLong(bool allergies)
    {
        // Arrange
        string tooLong = new('a', VenueAnswers.TextMaxLength + 1);

        // Act
        Result<VenueAnswers> result = allergies ? Create(allergies: tooLong) : Create(extraChildren: tooLong);

        // Assert
        result.Error.Should().Be(VenueAnswersErrors.TextTooLong);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(2)]
    public void Create_ShouldFail_WhenARuleIsUnknown(int which)
    {
        // Arrange
        var unknown = (BringOwnRule)99;

        // Act
        Result<VenueAnswers> result = which switch
        {
            0 => Create(ownCake: unknown),
            1 => Create(ownFoodAndDrinks: unknown),
            _ => Create(ownAnimator: unknown)
        };

        // Assert
        result.Error.Should().Be(VenueAnswersErrors.UnknownRule);
    }

    [Fact]
    public void Create_ShouldFail_WhenPartyPrivacyIsUnknown()
    {
        // Act
        Result<VenueAnswers> result = Create(party: (PartyPrivacy)99);

        // Assert
        result.Error.Should().Be(VenueAnswersErrors.UnknownPartyPrivacy);
    }

    [Fact]
    public void Answers_ShouldBeEqual_WhenValuesAreEqual()
    {
        // Act
        VenueAnswers first = Create(ownCake: BringOwnRule.Free).Value;
        VenueAnswers second = Create(ownCake: BringOwnRule.Free).Value;
        VenueAnswers other = Create(ownCake: BringOwnRule.NotAllowed).Value;

        // Assert
        first.Should().Be(second);
        other.Should().NotBe(first);
    }

    private static Result<VenueAnswers> Create(
        BringOwnRule? ownCake = null,
        int? ownCakeFee = null,
        BringOwnRule? ownFoodAndDrinks = null,
        int? ownFoodAndDrinksFee = null,
        PartyPrivacy? party = null,
        string? allergies = null,
        string? extraChildren = null,
        BringOwnRule? ownAnimator = null) =>
        VenueAnswers.Create(
            ownCake, ownCakeFee, ownFoodAndDrinks, ownFoodAndDrinksFee, party, allergies, cardPayment: null, extraChildren,
            ownAnimator);
}
