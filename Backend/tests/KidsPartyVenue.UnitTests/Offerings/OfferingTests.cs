using AwesomeAssertions;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Geography;
using KidsPartyVenue.Domain.Offerings;
using KidsPartyVenue.Domain.Phones;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;
using KidsPartyVenue.UnitTests.Providers;

namespace KidsPartyVenue.UnitTests.Offerings;

public sealed class OfferingTests
{
    private static readonly DateTime UtcNow = DateTime.UtcNow;
    private static readonly DateTime Later = UtcNow.AddHours(1);
    private static readonly GeoCoordinate Location = GeoCoordinate.Create(45.2389, 19.8441).Value;

    [Fact]
    public void Create_ShouldSetEveryField_WhenTermsAreValid()
    {
        // Arrange
        Provider provider = Venue();
        OfferingTerms terms = Terms() with
        {
            Name = "  Premium  ",
            WeekendPrice = 1_500m,
            MaxChildren = 25,
            IncludedItems = [" Torta ", "Sokovi"],
            GroupDiscount = new GroupDiscount(30, 10),
            Variants = [new VariantText(null, " Sa pićem za odrasle ", 5_000m)],
            Options = [new OptionText(null, "Diskoteka"), new OptionText(null, "Facepainting")]
        };

        // Act
        Result<Offering> result = Offering.Create(provider, terms, [], UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
        Offering offering = result.Value;
        offering.ProviderId.Should().Be(provider.Id);
        offering.Position.Should().Be(0);
        offering.Name.Should().Be("Premium");
        offering.PricingModel.Should().Be(PricingModel.PerChild);
        offering.Price.Should().Be(1_200m);
        offering.WeekendPrice.Should().Be(1_500m);
        offering.MinChildren.Should().Be(10);
        offering.MaxChildren.Should().Be(25);
        offering.DurationMinutes.Should().Be(120);
        offering.IncludedItems.Select(i => i.Text).Should().Equal("Torta", "Sokovi");
        offering.GroupDiscount.Should().Be(new GroupDiscount(30, 10));
        offering.Variants.Should().ContainSingle().Which.Name.Should().Be("Sa pićem za odrasle");
        offering.Options.Select(o => o.Name).Should().Equal("Diskoteka", "Facepainting");
        offering.CreatedAtUtc.Should().Be(UtcNow);
        offering.UpdatedAtUtc.Should().Be(UtcNow);
        offering.IsArchived.Should().BeFalse();
    }

    [Fact]
    public void Create_ShouldGoAfterTheLastActiveOffering_WhenThereAreGaps()
    {
        // Arrange
        Provider provider = Venue();
        Offering first = Offering.Create(provider, Terms(), [], UtcNow).Value;
        Offering second = Offering.Create(provider, Terms(), [first], UtcNow).Value;
        Offering third = Offering.Create(provider, Terms(), [first, second], UtcNow).Value;
        second.Archive(provider, UtcNow);

        // Act
        Offering fourth = Offering.Create(provider, Terms(), [first, third], UtcNow).Value;

        // Assert
        fourth.Position.Should().Be(3);
    }

    [Fact]
    public void Create_ShouldFail_WhenProviderHasMaxOfferings()
    {
        // Arrange
        Provider provider = Venue();
        List<Offering> active = [];
        for (int i = 0; i < Offering.MaxCount; i++)
        {
            active.Add(Offering.Create(provider, Terms(), active, UtcNow).Value);
        }

        // Act
        Result<Offering> result = Offering.Create(provider, Terms(), active, UtcNow);

        // Assert
        result.Error.Should().Be(OfferingErrors.TooMany);
    }

    [Fact]
    public void Create_ShouldFail_WhenProviderIsNotVenue()
    {
        // Act
        Result<Offering> result = Offering.Create(CreateProvider(ProviderCategory.Catering), Terms(), [], UtcNow);

        // Assert
        result.Error.Should().Be(OfferingErrors.NotForCategory);
    }

    [Fact]
    public void Create_ShouldFail_WhenProviderIsInReview()
    {
        // Act
        Result<Offering> result = Offering.Create(InReview(), Terms(), [], UtcNow);

        // Assert
        result.Error.Should().Be(ProviderErrors.InReview);
    }

    public static TheoryData<OfferingTerms, Error> InvalidTerms() => new()
    {
        { Terms() with { Name = "  " }, OfferingErrors.InvalidName },
        { Terms() with { Name = new string('a', Offering.NameMaxLength + 1) }, OfferingErrors.InvalidName },
        { Terms() with { PricingModel = (PricingModel)99 }, OfferingErrors.UnknownPricingModel },
        { Terms() with { Price = 0m }, OfferingErrors.InvalidPrice },
        { Terms() with { Price = Offering.MaxPrice + 1 }, OfferingErrors.InvalidPrice },
        { Terms() with { Price = 1_200.50m }, OfferingErrors.InvalidPrice },
        { Terms() with { WeekendPrice = 0m }, OfferingErrors.InvalidPrice },
        { Terms() with { MinChildren = 0 }, OfferingErrors.InvalidChildRange },
        { Terms() with { MinChildren = Offering.MaxChildrenLimit + 1 }, OfferingErrors.InvalidChildRange },
        { Terms() with { MaxChildren = 9 }, OfferingErrors.InvalidChildRange },
        { Terms() with { MaxChildren = Offering.MaxChildrenLimit + 1 }, OfferingErrors.InvalidChildRange },
        { Terms() with { DurationMinutes = 15 }, OfferingErrors.InvalidDuration },
        { Terms() with { DurationMinutes = Offering.MaxDurationMinutes + 15 }, OfferingErrors.InvalidDuration },
        { Terms() with { DurationMinutes = 100 }, OfferingErrors.InvalidDuration },
        { Terms() with { IncludedItems = [.. Enumerable.Repeat("Torta", Offering.MaxIncludedItems + 1)] }, OfferingErrors.InvalidIncludedItems },
        { Terms() with { IncludedItems = [" "] }, OfferingErrors.InvalidIncludedItems },
        { Terms() with { IncludedItems = [new string('a', OfferingIncludedItem.TextMaxLength + 1)] }, OfferingErrors.InvalidIncludedItems },
        { Terms() with { ExtraChild = new ExtraChildPrice(15, 800m) }, OfferingErrors.InvalidExtraChild },
        { Flat() with { ExtraChild = new ExtraChildPrice(0, 800m) }, OfferingErrors.InvalidExtraChild },
        { Flat() with { ExtraChild = new ExtraChildPrice(15, Offering.MaxExtraChildPrice + 1) }, OfferingErrors.InvalidExtraChild },
        { Flat() with { GroupDiscount = new GroupDiscount(30, 10) }, OfferingErrors.InvalidGroupDiscount },
        { Terms() with { GroupDiscount = new GroupDiscount(1, 10) }, OfferingErrors.InvalidGroupDiscount },
        { Terms() with { GroupDiscount = new GroupDiscount(30, Offering.MaxGroupDiscountPercent + 1) }, OfferingErrors.InvalidGroupDiscount },
        { Terms() with { Variants = [new VariantText(null, "Sa pićem", 0m)] }, OfferingErrors.InvalidVariant },
        { Terms() with { Variants = [new VariantText(null, "Sa pićem", 500.5m)] }, OfferingErrors.InvalidVariant },
        { Terms() with { Variants = [new VariantText(null, "Sa pićem", -(Offering.MaxPrice + 1))] }, OfferingErrors.InvalidVariant },
        { Terms() with { Variants = [new VariantText(null, " ", 500m)] }, OfferingErrors.InvalidVariant },
        { Terms() with { Variants = [.. Enumerable.Repeat(new VariantText(null, "Sa pićem", 500m), OfferingVariant.MaxCount + 1)] }, OfferingErrors.InvalidVariant },
        { Terms() with { Variants = [new VariantText(Guid.CreateVersion7(), "Sa pićem", 500m)] }, OfferingErrors.UnknownVariant },
        { Terms() with { Options = [new OptionText(null, "Diskoteka"), new OptionText(null, " diskoteka ")] }, OfferingErrors.InvalidOption },
        { Terms() with { Options = [new OptionText(null, new string('a', OfferingOption.NameMaxLength + 1))] }, OfferingErrors.InvalidOption },
        { Terms() with { Options = [.. Enumerable.Range(0, OfferingOption.MaxCount + 1).Select(i => new OptionText(null, $"Opcija {i}"))] }, OfferingErrors.InvalidOption },
        { Terms() with { Options = [new OptionText(Guid.CreateVersion7(), "Diskoteka")] }, OfferingErrors.UnknownOption }
    };

    [Theory]
    [MemberData(nameof(InvalidTerms))]
    public void Create_ShouldFail_WhenTermsAreInvalid(OfferingTerms terms, Error error)
    {
        // Act
        Result<Offering> result = Offering.Create(Venue(), terms, [], UtcNow);

        // Assert
        result.Error.Should().Be(error);
    }

    public static TheoryData<OfferingTerms> TermsAtTheLimits() => new()
    {
        Terms() with
        {
            Name = new string('a', Offering.NameMaxLength),
            Price = Offering.MaxPrice,
            WeekendPrice = 1m,
            MinChildren = 1,
            MaxChildren = Offering.MaxChildrenLimit,
            DurationMinutes = Offering.MinDurationMinutes,
            IncludedItems = [.. Enumerable.Repeat(new string('a', OfferingIncludedItem.TextMaxLength), Offering.MaxIncludedItems)],
            GroupDiscount = new GroupDiscount(2, Offering.MaxGroupDiscountPercent),
            Variants = [.. Enumerable.Repeat(new VariantText(null, new string('a', OfferingVariant.NameMaxLength), -Offering.MaxPrice), OfferingVariant.MaxCount)],
            Options = [.. Enumerable.Range(0, OfferingOption.MaxCount).Select(i => new OptionText(null, $"{i}".PadRight(OfferingOption.NameMaxLength, 'a')))]
        },
        Flat() with
        {
            DurationMinutes = Offering.MaxDurationMinutes,
            ExtraChild = new ExtraChildPrice(Offering.MaxChildrenLimit, Offering.MaxExtraChildPrice)
        }
    };

    [Theory]
    [MemberData(nameof(TermsAtTheLimits))]
    public void Create_ShouldSucceed_WhenTermsAreAtTheLimits(OfferingTerms terms)
    {
        // Act
        Result<Offering> result = Offering.Create(Venue(), terms, [], UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void Change_ShouldKeepAddAndRemoveVariantsAndOptions_WhenIdsAreSent()
    {
        // Arrange
        Provider provider = Venue();
        Offering offering = Offering.Create(provider, Terms() with
        {
            Variants = [new VariantText(null, "Sa pićem", 5_000m), new VariantText(null, "Bez torte", -2_000m)],
            Options = [new OptionText(null, "Diskoteka"), new OptionText(null, "Krila")]
        }, [], UtcNow).Value;
        OfferingVariant kept = offering.Variants.First();
        OfferingOption keptOption = offering.Options.Last();

        // Act
        Result result = offering.Change(provider, Terms() with
        {
            Variants = [new VariantText(null, "Duži termin", 3_000m), new VariantText(kept.Id, "Sa pićem za odrasle", 6_000m)],
            Options = [new OptionText(keptOption.Id, "Svetleća krila"), new OptionText(null, "Facepainting")]
        }, Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        offering.Variants.Should().HaveCount(2);
        offering.Variants.Select(v => v.Name).Should().Equal("Duži termin", "Sa pićem za odrasle");
        offering.Variants.Last().Should().BeSameAs(kept);
        kept.Surcharge.Should().Be(6_000m);
        kept.Position.Should().Be(1);
        offering.Options.Select(o => o.Name).Should().Equal("Svetleća krila", "Facepainting");
        offering.Options.First().Should().BeSameAs(keptOption);
        offering.UpdatedAtUtc.Should().Be(Later);
    }

    [Fact]
    public void Change_ShouldUpdateIncludedItemsInPlace_WhenListChanges()
    {
        // Arrange
        Provider provider = Venue();
        Offering offering = Offering.Create(provider, Terms() with { IncludedItems = ["Torta", "Sokovi", "Animator"] }, [], UtcNow).Value;
        OfferingIncludedItem first = offering.IncludedItems.First();

        // Act
        Result result = offering.Change(provider, Terms() with { IncludedItems = ["Torta i sokovi", "Animator"] }, Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        offering.IncludedItems.Select(i => i.Text).Should().Equal("Torta i sokovi", "Animator");
        offering.IncludedItems.First().Should().BeSameAs(first);
    }

    [Fact]
    public void Change_ShouldFail_WhenVariantIdIsSentTwice()
    {
        // Arrange
        Provider provider = Venue();
        Offering offering = Offering.Create(provider, Terms() with { Variants = [new VariantText(null, "Sa pićem", 5_000m)] }, [], UtcNow).Value;
        Guid id = offering.Variants.Single().Id;

        // Act
        Result result = offering.Change(provider, Terms() with
        {
            Variants = [new VariantText(id, "Sa pićem", 5_000m), new VariantText(id, "Sa pićem 2", 6_000m)]
        }, Later);

        // Assert
        result.Error.Should().Be(OfferingErrors.UnknownVariant);
        offering.Variants.Single().Name.Should().Be("Sa pićem");
    }

    [Fact]
    public void Change_ShouldKeepEverything_WhenTermsAreInvalid()
    {
        // Arrange
        Provider provider = Venue();
        Offering offering = Offering.Create(provider, Terms(), [], UtcNow).Value;

        // Act
        Result result = offering.Change(provider, Terms() with { Name = "Novo", Price = 0m }, Later);

        // Assert
        result.Error.Should().Be(OfferingErrors.InvalidPrice);
        offering.Name.Should().Be("Osnovni");
        offering.UpdatedAtUtc.Should().Be(UtcNow);
    }

    [Fact]
    public void Change_ShouldFail_WhenProviderIsInReview()
    {
        // Arrange
        Offering offering = Offering.Create(Venue(), Terms(), [], UtcNow).Value;

        // Act
        Result result = offering.Change(InReview(), Terms(), Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.InReview);
    }

    [Fact]
    public void Change_ShouldFail_WhenArchived()
    {
        // Arrange
        Provider provider = Venue();
        Offering offering = Offering.Create(provider, Terms(), [], UtcNow).Value;
        offering.Archive(provider, UtcNow);

        // Act
        Result result = offering.Change(provider, Terms(), Later);

        // Assert
        result.Error.Should().Be(OfferingErrors.NotFound);
    }

    [Fact]
    public void Archive_ShouldSetArchivedAt_WhenActive()
    {
        // Arrange
        Provider provider = Venue();
        Offering offering = Offering.Create(provider, Terms(), [], UtcNow).Value;

        // Act
        Result result = offering.Archive(provider, Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        offering.ArchivedAtUtc.Should().Be(Later);
        offering.IsArchived.Should().BeTrue();
    }

    [Fact]
    public void Archive_ShouldFail_WhenAlreadyArchived()
    {
        // Arrange
        Provider provider = Venue();
        Offering offering = Offering.Create(provider, Terms(), [], UtcNow).Value;
        offering.Archive(provider, UtcNow);

        // Act
        Result result = offering.Archive(provider, Later);

        // Assert
        result.Error.Should().Be(OfferingErrors.NotFound);
        offering.ArchivedAtUtc.Should().Be(UtcNow);
    }

    [Fact]
    public void Archive_ShouldFail_WhenProviderIsInReview()
    {
        // Arrange
        Offering offering = Offering.Create(Venue(), Terms(), [], UtcNow).Value;

        // Act
        Result result = offering.Archive(InReview(), Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.InReview);
    }

    [Fact]
    public void Reorder_ShouldSetPositions_WhenOrderListsEveryActiveOffering()
    {
        // Arrange
        Provider provider = Venue();
        Offering first = Offering.Create(provider, Terms(), [], UtcNow).Value;
        Offering second = Offering.Create(provider, Terms(), [first], UtcNow).Value;
        Offering third = Offering.Create(provider, Terms(), [first, second], UtcNow).Value;

        // Act
        Result result = Offering.Reorder(provider, [first, second, third], [third.Id, first.Id, second.Id], Later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        third.Position.Should().Be(0);
        first.Position.Should().Be(1);
        second.Position.Should().Be(2);
        third.UpdatedAtUtc.Should().Be(Later);
    }

    public static TheoryData<int[]> MismatchedOrders() => new()
    {
        new[] { 0 },
        new[] { 0, 1, 1 },
        new[] { 0, 1, -1 },
        new[] { 0, 1, 2 }
    };

    [Theory]
    [MemberData(nameof(MismatchedOrders))]
    public void Reorder_ShouldFail_WhenOrderDoesNotMatchActiveOfferings(int[] indexes)
    {
        // Arrange: index -1 is an unknown ID, index 2 an offering that isn't active
        Provider provider = Venue();
        Offering first = Offering.Create(provider, Terms(), [], UtcNow).Value;
        Offering second = Offering.Create(provider, Terms(), [first], UtcNow).Value;
        Offering archived = Offering.Create(provider, Terms(), [first, second], UtcNow).Value;
        Guid[] ids = [first.Id, second.Id, archived.Id];
        List<Guid> order = [.. indexes.Select(i => i < 0 ? Guid.CreateVersion7() : ids[i])];

        // Act
        Result result = Offering.Reorder(provider, [first, second], order, Later);

        // Assert
        result.Error.Should().Be(OfferingErrors.OrderMismatch);
        first.Position.Should().Be(0);
    }

    [Fact]
    public void Reorder_ShouldFail_WhenProviderIsInReview()
    {
        // Act
        Result result = Offering.Reorder(InReview(), [], [], Later);

        // Assert
        result.Error.Should().Be(ProviderErrors.InReview);
    }

    private static OfferingTerms Terms() =>
        new("Osnovni", PricingModel.PerChild, 1_200m, null, 10, null, 120, [], null, null, [], []);

    private static OfferingTerms Flat() =>
        Terms() with { PricingModel = PricingModel.Flat, Price = 15_000m, MinChildren = 1 };

    private static Provider Venue() => CreateProvider(ProviderCategory.Venue);

    private static Provider InReview()
    {
        Provider provider = Venue();
        provider.ChangeBookingPolicy(BookingPolicy.Create(DepositType.None, null, null, 7).Value, UtcNow);
        provider.ChangeVenueDetails(VenueDetails.Create(30, null, 3, 10).Value, UtcNow);
        provider.AddPhotos(UtcNow);
        provider.SubmitForReview(ownersUnconfirmed: false, hasActiveOffering: true, UtcNow).IsSuccess.Should().BeTrue();

        return provider;
    }

    private static Provider CreateProvider(ProviderCategory category) =>
        Provider.Create(
            "igraonica-zeka", "Igraonica Zeka", category, null, "Bulevar oslobođenja 1", Guid.CreateVersion7(), null,
            cityHasDistricts: false, Location, PhoneNumber.Create("064 123 4567").Value, isClaimed: true, UtcNow).Value;
}
