using AwesomeAssertions;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Amenities;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Cities;
using KidsPartyVenue.Domain.Geography;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Phones;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.UnitTests.Providers;

public sealed class ProviderTests
{
    private static readonly Guid CityId = Guid.CreateVersion7();
    private static readonly GeoCoordinate Location = GeoCoordinate.Create(45.2389, 19.8441).Value;
    private static readonly District Liman = District.Create(CityId, "liman", LocalizedText.Create("Liman").Value, Location).Value;
    private static readonly PhoneNumber Phone = PhoneNumber.Create("064 123 4567").Value;
    private static readonly DateTime UtcNow = DateTime.UtcNow;
    private static readonly Amenity Parking = CreateAmenity("parking");
    private static readonly Amenity Trampoline = CreateAmenity("trampolina");
    private static readonly Amenity BallPit = CreateAmenity("bazen-sa-lopticama");

    [Fact]
    public void Create_ShouldReturnDraft_WhenInputIsValid()
    {
        // Act
        Result<Provider> result = Provider.Create(
            "igraonica-zeka", "  Igraonica Zeka ", ProviderCategory.Venue, " Rođendani za decu ", " Bulevar oslobođenja 1 ",
            CityId, Liman, cityHasDistricts: true, Location, Phone, isClaimed: false, UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
        Provider provider = result.Value;
        provider.Id.Should().NotBeEmpty();
        provider.Slug.Should().Be("igraonica-zeka");
        provider.Name.Should().Be("Igraonica Zeka");
        provider.Category.Should().Be(ProviderCategory.Venue);
        provider.Description.Should().Be("Rođendani za decu");
        provider.Address.Should().Be("Bulevar oslobođenja 1");
        provider.CityId.Should().Be(CityId);
        provider.DistrictId.Should().Be(Liman.Id);
        provider.Location.Should().Be(Location);
        provider.Phone.Should().Be(Phone);
        provider.Status.Should().Be(ProviderStatus.Draft);
        provider.ClaimedAtUtc.Should().BeNull();
        provider.IsClaimed.Should().BeFalse();
        provider.HiddenAtUtc.Should().BeNull();
        provider.IsBlocked.Should().BeFalse();
        provider.CreatedAtUtc.Should().Be(UtcNow);
        provider.UpdatedAtUtc.Should().Be(UtcNow);
    }

    [Fact]
    public void Create_ShouldSetClaimedAt_WhenCreatedAsClaimed()
    {
        // Act
        Result<Provider> result = Create(isClaimed: true);

        // Assert
        result.Value.ClaimedAtUtc.Should().Be(UtcNow);
        result.Value.IsClaimed.Should().BeTrue();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_ShouldStoreNoDescription_WhenItIsBlank(string? description)
    {
        // Act
        Result<Provider> result = Create(description: description);

        // Assert
        result.Value.Description.Should().BeNull();
    }

    [Fact]
    public void Create_ShouldStoreNoPhone_WhenItIsMissing()
    {
        // Act
        Result<Provider> result = Create(phone: null);

        // Assert
        result.IsSuccess.Should().BeTrue();
        result.Value.Phone.Should().BeNull();
    }

    [Theory]
    [InlineData("")]
    [InlineData("Igraonica-Zeka")]
    [InlineData("igraonica zeka")]
    [InlineData("igraonica--zeka")]
    [InlineData("čigra")]
    [InlineData(null)]
    public void Create_ShouldFail_WhenSlugIsInvalid(string? slug)
    {
        // Act
        Result<Provider> result = Create(slug: slug);

        // Assert
        result.Error.Should().Be(ProviderErrors.InvalidSlug);
    }

    [Fact]
    public void Create_ShouldFail_WhenSlugIsReserved()
    {
        // Act
        Result<Provider> result = Create(slug: "kvart");

        // Assert
        result.Error.Should().Be(ProviderErrors.ReservedSlug);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_ShouldFail_WhenNameIsBlank(string? name)
    {
        // Act
        Result<Provider> result = Create(name: name);

        // Assert
        result.Error.Should().Be(ProviderErrors.NameRequired);
    }

    [Fact]
    public void Create_ShouldAcceptAName_AtItsMaxLength()
    {
        // Act
        Result<Provider> result = Create(name: new string('a', Provider.NameMaxLength));

        // Assert
        result.IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void Create_ShouldFail_WhenNameIsTooLong()
    {
        // Act
        Result<Provider> result = Create(name: new string('a', Provider.NameMaxLength + 1));

        // Assert
        result.Error.Should().Be(ProviderErrors.NameTooLong);
    }

    [Fact]
    public void Create_ShouldFail_WhenCategoryIsUnknown()
    {
        // Act
        Result<Provider> result = Create(category: (ProviderCategory)99);

        // Assert
        result.Error.Should().Be(ProviderErrors.UnknownCategory);
    }

    [Fact]
    public void Create_ShouldAcceptADescription_AtItsMaxLength()
    {
        // Act
        Result<Provider> result = Create(description: new string('a', Provider.DescriptionMaxLength));

        // Assert
        result.IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void Create_ShouldFail_WhenDescriptionIsTooLong()
    {
        // Act
        Result<Provider> result = Create(description: new string('a', Provider.DescriptionMaxLength + 1));

        // Assert
        result.Error.Should().Be(ProviderErrors.DescriptionTooLong);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_ShouldFail_WhenAddressIsBlank(string? address)
    {
        // Act
        Result<Provider> result = Create(address: address);

        // Assert
        result.Error.Should().Be(ProviderErrors.AddressRequired);
    }

    [Fact]
    public void Create_ShouldAcceptAnAddress_AtItsMaxLength()
    {
        // Act
        Result<Provider> result = Create(address: new string('a', Provider.AddressMaxLength));

        // Assert
        result.IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void Create_ShouldFail_WhenAddressIsTooLong()
    {
        // Act
        Result<Provider> result = Create(address: new string('a', Provider.AddressMaxLength + 1));

        // Assert
        result.Error.Should().Be(ProviderErrors.AddressTooLong);
    }

    [Fact]
    public void Create_ShouldFail_WhenDistrictIsInAnotherCity()
    {
        // Arrange
        District otherCityDistrict = District.Create(Guid.CreateVersion7(), "centar", LocalizedText.Create("Centar").Value, Location).Value;

        // Act
        Result<Provider> result = Create(district: otherCityDistrict, cityHasDistricts: true);

        // Assert
        result.Error.Should().Be(ProviderErrors.DistrictNotInCity);
    }

    [Fact]
    public void Create_ShouldFail_WhenCityHasDistrictsAndNoneIsGiven()
    {
        // Act
        Result<Provider> result = Create(district: null, cityHasDistricts: true);

        // Assert
        result.Error.Should().Be(ProviderErrors.DistrictRequired);
    }

    [Fact]
    public void Create_ShouldSucceedWithoutDistrict_WhenCityHasNone()
    {
        // Act
        Result<Provider> result = Create(district: null, cityHasDistricts: false);

        // Assert
        result.IsSuccess.Should().BeTrue();
        result.Value.DistrictId.Should().BeNull();
    }

    [Theory]
    [InlineData(19.8441, 45.2389)]
    [InlineData(48.2082, 16.3738)]
    [InlineData(41.7, 21.0)]
    [InlineData(44.0, 23.2)]
    public void Create_ShouldFail_WhenLocationIsOutsideSerbia(double latitude, double longitude)
    {
        // Act
        Result<Provider> result = Create(location: GeoCoordinate.Create(latitude, longitude).Value);

        // Assert
        result.Error.Should().Be(ProviderErrors.LocationOutsideSerbia);
    }

    [Fact]
    public void Create_ShouldLeaveBookingPolicyEmpty()
    {
        // Act
        Result<Provider> result = Create();

        // Assert
        result.Value.BookingPolicy.Should().BeNull();
    }

    [Fact]
    public void ChangeBookingPolicy_ShouldSetPolicyAndUpdatedAt()
    {
        // Arrange
        Provider provider = Create().Value;
        BookingPolicy policy = BookingPolicy.Create(DepositType.Percentage, 30, 3, 7).Value;
        DateTime later = UtcNow.AddMinutes(5);

        // Act
        provider.ChangeBookingPolicy(policy, later);

        // Assert
        provider.BookingPolicy.Should().Be(policy);
        provider.UpdatedAtUtc.Should().Be(later);
        provider.CreatedAtUtc.Should().Be(UtcNow);
    }

    [Fact]
    public void ChangeBookingPolicy_ShouldThrow_WhenPolicyIsNull()
    {
        // Arrange
        Provider provider = Create().Value;

        // Act
        Action act = () => provider.ChangeBookingPolicy(null!, UtcNow);

        // Assert
        act.Should().Throw<ArgumentNullException>();
    }

    [Fact]
    public void Create_ShouldLeaveVenueDetailsEmpty()
    {
        // Act
        Result<Provider> result = Create();

        // Assert
        result.Value.VenueDetails.Should().BeNull();
    }

    [Fact]
    public void ChangeVenueDetails_ShouldSetDetailsAndUpdatedAt_WhenProviderIsAVenue()
    {
        // Arrange
        Provider provider = Create().Value;
        VenueDetails details = CreateVenueDetails();
        DateTime later = UtcNow.AddMinutes(5);

        // Act
        Result result = provider.ChangeVenueDetails(details, later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.VenueDetails.Should().Be(details);
        provider.UpdatedAtUtc.Should().Be(later);
        provider.CreatedAtUtc.Should().Be(UtcNow);
    }

    [Theory]
    [InlineData(ProviderCategory.Catering)]
    [InlineData(ProviderCategory.Cakes)]
    public void ChangeVenueDetails_ShouldFail_WhenProviderIsNotAVenue(ProviderCategory category)
    {
        // Arrange
        Provider provider = Create(category: category).Value;

        // Act
        Result result = provider.ChangeVenueDetails(CreateVenueDetails(), UtcNow.AddMinutes(5));

        // Assert
        result.Error.Should().Be(ProviderErrors.VenueDetailsNotForCategory);
        provider.VenueDetails.Should().BeNull();
        provider.UpdatedAtUtc.Should().Be(UtcNow);
    }

    [Fact]
    public void ChangeVenueDetails_ShouldThrow_WhenDetailsAreNull()
    {
        // Arrange
        Provider provider = Create().Value;

        // Act
        Action act = () => provider.ChangeVenueDetails(null!, UtcNow);

        // Assert
        act.Should().Throw<ArgumentNullException>();
    }

    [Fact]
    public void Create_ShouldLeaveVenueAnswersAndQuestionsEmpty()
    {
        // Act
        Result<Provider> result = Create();

        // Assert
        result.Value.VenueAnswers.Should().BeNull();
        result.Value.Questions.Should().BeEmpty();
    }

    [Fact]
    public void ChangeVenueAnswers_ShouldSetAnswersQuestionsAndUpdatedAt_WhenProviderIsAVenue()
    {
        // Arrange
        Provider provider = Create().Value;
        VenueAnswers answers = CreateVenueAnswers();
        DateTime later = UtcNow.AddMinutes(5);

        // Act
        Result result = provider.ChangeVenueAnswers(
            answers, [new QuestionAndAnswer("  Ima li lifta? ", " Da. "), new QuestionAndAnswer("Ima li WiFi?", "Ima.")], later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.VenueAnswers.Should().Be(answers);
        provider.Questions.Select(q => (q.Position, q.Question, q.Answer))
            .Should().Equal((0, "Ima li lifta?", "Da."), (1, "Ima li WiFi?", "Ima."));
        provider.UpdatedAtUtc.Should().Be(later);
    }

    [Fact]
    public void ChangeVenueAnswers_ShouldStoreNull_WhenNothingIsAnswered()
    {
        // Arrange
        Provider provider = Create().Value;
        provider.ChangeVenueAnswers(CreateVenueAnswers(), [], UtcNow);
        VenueAnswers empty = VenueAnswers.Create(null, null, null, null, null, " ", null, "", null).Value;

        // Act
        Result result = provider.ChangeVenueAnswers(empty, [], UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.VenueAnswers.Should().BeNull();
    }

    [Fact]
    public void ChangeVenueAnswers_ShouldUpdateInPlaceAndDropTheRest_WhenQuestionsAreReplaced()
    {
        // Arrange
        Provider provider = Create().Value;
        provider.ChangeVenueAnswers(
            CreateVenueAnswers(),
            [new QuestionAndAnswer("Prvo?", "Da."), new QuestionAndAnswer("Drugo?", "Ne."), new QuestionAndAnswer("Treće?", "Možda.")],
            UtcNow);
        ProviderQuestion first = provider.Questions.First();

        // Act
        Result result = provider.ChangeVenueAnswers(
            CreateVenueAnswers(), [new QuestionAndAnswer("Drugo?", "Ne."), new QuestionAndAnswer("Prvo?", "Da.")], UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Questions.Select(q => (q.Position, q.Question)).Should().Equal((0, "Drugo?"), (1, "Prvo?"));
        provider.Questions.First().Should().BeSameAs(first);
    }

    [Fact]
    public void ChangeVenueAnswers_ShouldAcceptQuestions_AtTheirLimits()
    {
        // Arrange
        Provider provider = Create().Value;
        List<QuestionAndAnswer> questions = Enumerable.Range(0, ProviderQuestion.MaxCount)
            .Select(_ => new QuestionAndAnswer(
                new string('q', ProviderQuestion.QuestionMaxLength), new string('a', ProviderQuestion.AnswerMaxLength)))
            .ToList();

        // Act
        Result result = provider.ChangeVenueAnswers(CreateVenueAnswers(), questions, UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Questions.Should().HaveCount(ProviderQuestion.MaxCount);
    }

    [Fact]
    public void ChangeVenueAnswers_ShouldFail_WhenThereAreTooManyQuestions()
    {
        // Arrange
        Provider provider = Create().Value;
        List<QuestionAndAnswer> questions = Enumerable.Range(0, ProviderQuestion.MaxCount + 1)
            .Select(i => new QuestionAndAnswer($"Pitanje {i}?", "Da."))
            .ToList();

        // Act
        Result result = provider.ChangeVenueAnswers(CreateVenueAnswers(), questions, UtcNow.AddMinutes(5));

        // Assert
        result.Error.Should().Be(ProviderErrors.TooManyQuestions);
        provider.VenueAnswers.Should().BeNull();
        provider.Questions.Should().BeEmpty();
        provider.UpdatedAtUtc.Should().Be(UtcNow);
    }

    [Theory]
    [InlineData("", "Da.")]
    [InlineData("Pitanje?", "  ")]
    [InlineData(null, "Da.")]
    [InlineData("Pitanje?", null)]
    [InlineData("long", "Da.")]
    [InlineData("Pitanje?", "long")]
    public void ChangeVenueAnswers_ShouldFail_WhenAQuestionIsInvalid(string? question, string? answer)
    {
        // Arrange
        Provider provider = Create().Value;
        string? text = question == "long" ? new string('q', ProviderQuestion.QuestionMaxLength + 1) : question;
        string? reply = answer == "long" ? new string('a', ProviderQuestion.AnswerMaxLength + 1) : answer;

        // Act
        Result result = provider.ChangeVenueAnswers(CreateVenueAnswers(), [new QuestionAndAnswer(text!, reply!)], UtcNow);

        // Assert
        result.Error.Should().Be(ProviderErrors.InvalidQuestion);
        provider.VenueAnswers.Should().BeNull();
    }

    [Theory]
    [InlineData(ProviderCategory.Catering)]
    [InlineData(ProviderCategory.Cakes)]
    public void ChangeVenueAnswers_ShouldFail_WhenProviderIsNotAVenue(ProviderCategory category)
    {
        // Arrange
        Provider provider = Create(category: category).Value;

        // Act
        Result result = provider.ChangeVenueAnswers(
            CreateVenueAnswers(), [new QuestionAndAnswer("Pitanje?", "Da.")], UtcNow.AddMinutes(5));

        // Assert
        result.Error.Should().Be(ProviderErrors.VenueAnswersNotForCategory);
        provider.VenueAnswers.Should().BeNull();
        provider.Questions.Should().BeEmpty();
        provider.UpdatedAtUtc.Should().Be(UtcNow);
    }

    [Fact]
    public void ChangeVenueAnswers_ShouldThrow_WhenAnswersOrQuestionsAreNull()
    {
        // Arrange
        Provider provider = Create().Value;

        // Act
        Action withoutAnswers = () => provider.ChangeVenueAnswers(null!, [], UtcNow);
        Action withoutQuestions = () => provider.ChangeVenueAnswers(CreateVenueAnswers(), null!, UtcNow);

        // Assert
        withoutAnswers.Should().Throw<ArgumentNullException>();
        withoutQuestions.Should().Throw<ArgumentNullException>();
    }

    [Fact]
    public void Create_ShouldLeaveProfileFactsAndHighlightsEmpty()
    {
        // Act
        Provider provider = Create().Value;

        // Assert
        provider.AreaLabel.Should().BeNull();
        provider.TransitNote.Should().BeNull();
        provider.ParkingNote.Should().BeNull();
        provider.TourUrl.Should().BeNull();
        provider.Highlights.Should().BeEmpty();
    }

    [Fact]
    public void ChangeProfileFacts_ShouldSetTrimmedFactsAndUpdatedAt()
    {
        // Arrange
        Provider provider = Create().Value;
        DateTime later = UtcNow.AddMinutes(5);

        // Act
        Result result = provider.ChangeProfileFacts(
            " Liman 2 ", " Autobus 4 i 9 ", "Besplatan parking", " https://my.matterport.com/show/?m=abc ", later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.AreaLabel.Should().Be("Liman 2");
        provider.TransitNote.Should().Be("Autobus 4 i 9");
        provider.ParkingNote.Should().Be("Besplatan parking");
        provider.TourUrl.Should().Be("https://my.matterport.com/show/?m=abc");
        provider.UpdatedAtUtc.Should().Be(later);
    }

    [Fact]
    public void ChangeProfileFacts_ShouldClearFacts_WhenTheyAreBlank()
    {
        // Arrange
        Provider provider = Create().Value;
        provider.ChangeProfileFacts("Liman 2", "Autobus 4", "Parking", "https://kuula.co/share/abc", UtcNow);

        // Act
        Result result = provider.ChangeProfileFacts(null, "  ", "", null, UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.AreaLabel.Should().BeNull();
        provider.TransitNote.Should().BeNull();
        provider.ParkingNote.Should().BeNull();
        provider.TourUrl.Should().BeNull();
    }

    [Fact]
    public void ChangeProfileFacts_ShouldAcceptTexts_AtTheirMaxLength()
    {
        // Arrange
        Provider provider = Create().Value;
        string tour = "https://kuula.co/" + new string('a', Provider.TourUrlMaxLength - "https://kuula.co/".Length);

        // Act
        Result result = provider.ChangeProfileFacts(
            new string('a', Provider.AreaLabelMaxLength), new string('t', Provider.NoteMaxLength),
            new string('p', Provider.NoteMaxLength), tour, UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
    }

    [Theory]
    [InlineData("area")]
    [InlineData("transit")]
    [InlineData("parking")]
    public void ChangeProfileFacts_ShouldFailAndChangeNothing_WhenATextIsTooLong(string field)
    {
        // Arrange
        Provider provider = Create().Value;
        string area = field == "area" ? new string('a', Provider.AreaLabelMaxLength + 1) : "Liman";
        string transit = field == "transit" ? new string('t', Provider.NoteMaxLength + 1) : "Autobus";
        string parking = field == "parking" ? new string('p', Provider.NoteMaxLength + 1) : "Parking";

        // Act
        Result result = provider.ChangeProfileFacts(area, transit, parking, null, UtcNow.AddMinutes(5));

        // Assert
        result.Error.Should().Be(field == "area" ? ProviderErrors.AreaLabelTooLong : ProviderErrors.NoteTooLong);
        provider.AreaLabel.Should().BeNull();
        provider.UpdatedAtUtc.Should().Be(UtcNow);
    }

    [Theory]
    [InlineData("http://kuula.co/share/abc")]
    [InlineData("kuula.co/share/abc")]
    [InlineData("/tour")]
    [InlineData("ftp://kuula.co/abc")]
    [InlineData("https://")]
    [InlineData("javascript:alert(1)")]
    [InlineData("long")]
    public void ChangeProfileFacts_ShouldFail_WhenTourUrlIsNotAnHttpsAddress(string tourUrl)
    {
        // Arrange
        Provider provider = Create().Value;
        string url = tourUrl == "long" ? "https://kuula.co/" + new string('a', Provider.TourUrlMaxLength) : tourUrl;

        // Act
        Result result = provider.ChangeProfileFacts(null, null, null, url, UtcNow);

        // Assert
        result.Error.Should().Be(ProviderErrors.InvalidTourUrl);
        provider.TourUrl.Should().BeNull();
    }

    [Fact]
    public void ChangeHighlights_ShouldSetTrimmedHighlightsInOrder()
    {
        // Arrange
        Provider provider = Create().Value;
        DateTime later = UtcNow.AddMinutes(5);

        // Act
        Result result = provider.ChangeHighlights(
            [new HighlightText(" trees ", " Dvorište ", " ograđeno, 120 m² "), new HighlightText("snowflake", "Klima", "  ")],
            later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Highlights.Select(h => (h.Position, h.Icon, h.Title, h.Note))
            .Should().Equal((0, "trees", "Dvorište", "ograđeno, 120 m²"), (1, "snowflake", "Klima", (string?)null));
        provider.UpdatedAtUtc.Should().Be(later);
    }

    [Fact]
    public void ChangeHighlights_ShouldUpdateInPlaceAndDropTheRest_WhenListIsReplaced()
    {
        // Arrange
        Provider provider = Create().Value;
        provider.ChangeHighlights(
            [new HighlightText("trees", "Dvorište", null), new HighlightText("snowflake", "Klima", null), new HighlightText("ban", "Nepušački", null)],
            UtcNow);
        ProviderHighlight first = provider.Highlights.First();

        // Act
        Result result = provider.ChangeHighlights([new HighlightText("snowflake", "Klima", "svuda")], UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Highlights.Should().ContainSingle().Which.Should().BeSameAs(first);
        first.Title.Should().Be("Klima");
        first.Note.Should().Be("svuda");
    }

    [Fact]
    public void ChangeHighlights_ShouldAcceptHighlights_AtTheirLimits()
    {
        // Arrange
        Provider provider = Create().Value;
        List<HighlightText> highlights = Enumerable.Range(0, ProviderHighlight.MaxCount)
            .Select(_ => new HighlightText(
                new string('a', ProviderHighlight.IconMaxLength), new string('t', ProviderHighlight.TitleMaxLength),
                new string('n', ProviderHighlight.NoteMaxLength)))
            .ToList();

        // Act
        Result result = provider.ChangeHighlights(highlights, UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Highlights.Should().HaveCount(ProviderHighlight.MaxCount);
    }

    [Fact]
    public void ChangeHighlights_ShouldFailAndChangeNothing_WhenThereAreTooMany()
    {
        // Arrange
        Provider provider = Create().Value;
        List<HighlightText> highlights = Enumerable.Range(0, ProviderHighlight.MaxCount + 1)
            .Select(i => new HighlightText("star", $"Stavka {i}", null))
            .ToList();

        // Act
        Result result = provider.ChangeHighlights(highlights, UtcNow.AddMinutes(5));

        // Assert
        result.Error.Should().Be(ProviderErrors.TooManyHighlights);
        provider.Highlights.Should().BeEmpty();
        provider.UpdatedAtUtc.Should().Be(UtcNow);
    }

    [Theory]
    [InlineData("", "Dvorište", null)]
    [InlineData("Trees", "Dvorište", null)]
    [InlineData("square_parking", "Parking", null)]
    [InlineData("-trees", "Dvorište", null)]
    [InlineData("trees-", "Dvorište", null)]
    [InlineData("square--parking", "Parking", null)]
    [InlineData("longicon", "Dvorište", null)]
    [InlineData("trees", " ", null)]
    [InlineData("trees", null, null)]
    [InlineData("trees", "longtitle", null)]
    [InlineData("trees", "Dvorište", "longnote")]
    public void ChangeHighlights_ShouldFail_WhenAHighlightIsInvalid(string? icon, string? title, string? note)
    {
        // Arrange
        Provider provider = Create().Value;
        string? i = icon == "longicon" ? new string('a', ProviderHighlight.IconMaxLength + 1) : icon;
        string? t = title == "longtitle" ? new string('t', ProviderHighlight.TitleMaxLength + 1) : title;
        string? n = note == "longnote" ? new string('n', ProviderHighlight.NoteMaxLength + 1) : note;

        // Act
        Result result = provider.ChangeHighlights([new HighlightText(i!, t!, n)], UtcNow);

        // Assert
        result.Error.Should().Be(ProviderErrors.InvalidHighlight);
        provider.Highlights.Should().BeEmpty();
    }

    [Theory]
    [InlineData(ProviderCategory.Catering)]
    [InlineData(ProviderCategory.Cakes)]
    public void ChangeHighlightsAndFacts_ShouldSucceed_ForAnyCategory(ProviderCategory category)
    {
        // Arrange
        Provider provider = Create(category: category).Value;

        // Act
        Result highlights = provider.ChangeHighlights([new HighlightText("truck", "Dostava", "u celom gradu")], UtcNow);
        Result facts = provider.ChangeProfileFacts("Liman", null, "Ispred radnje", null, UtcNow);

        // Assert
        highlights.IsSuccess.Should().BeTrue();
        facts.IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void ChangeHighlights_ShouldThrow_WhenHighlightsAreNull()
    {
        // Arrange
        Provider provider = Create().Value;

        // Act
        Action act = () => provider.ChangeHighlights(null!, UtcNow);

        // Assert
        act.Should().Throw<ArgumentNullException>();
    }

    [Fact]
    public void ChangeExtras_ShouldSetTrimmedExtrasInOrder()
    {
        // Arrange
        Provider provider = Create().Value;
        DateTime later = UtcNow.AddMinutes(5);

        // Act
        Result result = provider.ChangeExtras(
            [new ExtraText(null, " Torta ", " 2 kg ", 5000m), new ExtraText(null, "Dodatni sat", "  ", 3000m)],
            later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Extras.Select(e => (e.Position, e.Name, e.Note, e.Price))
            .Should().Equal((0, "Torta", "2 kg", 5000m), (1, "Dodatni sat", (string?)null, 3000m));
        provider.Extras.Select(e => e.Id).Should().OnlyContain(id => id != Guid.Empty).And.OnlyHaveUniqueItems();
        provider.UpdatedAtUtc.Should().Be(later);
    }

    [Fact]
    public void ChangeExtras_ShouldKeepIdsReorderRenameAndRemove_WhenListIsReplaced()
    {
        // Arrange
        Provider provider = Create().Value;
        provider.ChangeExtras(
            [new ExtraText(null, "Torta", "2 kg", 5000m), new ExtraText(null, "Baloni", null, 2500m), new ExtraText(null, "Fotograf", "1 sat", 4000m)],
            UtcNow);
        Guid[] ids = [.. provider.Extras.Select(e => e.Id)];

        // Act
        Result result = provider.ChangeExtras(
            [new ExtraText(ids[2], "Fotograf", "2 sata", 7000m), new ExtraText(null, "Dodatni sat", null, 3000m), new ExtraText(ids[0], "Torta iz poslastičarnice", "2 kg", 5000m)],
            UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Extras.Select(e => (e.Position, e.Name, e.Note, e.Price)).Should().Equal(
            (0, "Fotograf", "2 sata", 7000m), (1, "Dodatni sat", (string?)null, 3000m), (2, "Torta iz poslastičarnice", "2 kg", 5000m));
        provider.Extras.ElementAt(0).Id.Should().Be(ids[2]);
        provider.Extras.ElementAt(1).Id.Should().NotBe(ids[1]);
        provider.Extras.ElementAt(2).Id.Should().Be(ids[0]);
    }

    [Fact]
    public void ChangeExtras_ShouldRemoveAll_WhenListIsEmpty()
    {
        // Arrange
        Provider provider = Create().Value;
        provider.ChangeExtras([new ExtraText(null, "Torta", null, 5000m)], UtcNow);

        // Act
        Result result = provider.ChangeExtras([], UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Extras.Should().BeEmpty();
    }

    [Fact]
    public void ChangeExtras_ShouldAcceptExtras_AtTheirLimits()
    {
        // Arrange
        Provider provider = Create().Value;
        List<ExtraText> extras = Enumerable.Range(0, ProviderExtra.MaxCount)
            .Select(i => new ExtraText(
                null, $"{i}{new string('e', ProviderExtra.NameMaxLength - 1)}", new string('n', ProviderExtra.NoteMaxLength),
                i == 0 ? 1m : ProviderExtra.MaxPrice))
            .ToList();

        // Act
        Result result = provider.ChangeExtras(extras, UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Extras.Should().HaveCount(ProviderExtra.MaxCount);
    }

    [Fact]
    public void ChangeExtras_ShouldFailAndChangeNothing_WhenThereAreTooMany()
    {
        // Arrange
        Provider provider = Create().Value;
        List<ExtraText> extras = Enumerable.Range(0, ProviderExtra.MaxCount + 1)
            .Select(i => new ExtraText(null, $"Dodatak {i}", null, 1000m))
            .ToList();

        // Act
        Result result = provider.ChangeExtras(extras, UtcNow.AddMinutes(5));

        // Assert
        result.Error.Should().Be(ProviderErrors.TooManyExtras);
        provider.Extras.Should().BeEmpty();
        provider.UpdatedAtUtc.Should().Be(UtcNow);
    }

    [Theory]
    [InlineData("", null, 1000)]
    [InlineData(" ", null, 1000)]
    [InlineData(null, null, 1000)]
    [InlineData("longname", null, 1000)]
    [InlineData("Torta", "longnote", 1000)]
    [InlineData("Torta", null, 0)]
    [InlineData("Torta", null, -500)]
    [InlineData("Torta", null, 100.5)]
    [InlineData("Torta", null, 100001)]
    public void ChangeExtras_ShouldFail_WhenAnExtraIsInvalid(string? name, string? note, double price)
    {
        // Arrange
        Provider provider = Create().Value;
        string? n = name == "longname" ? new string('e', ProviderExtra.NameMaxLength + 1) : name;
        string? nt = note == "longnote" ? new string('n', ProviderExtra.NoteMaxLength + 1) : note;

        // Act
        Result result = provider.ChangeExtras([new ExtraText(null, n!, nt, (decimal)price)], UtcNow);

        // Assert
        result.Error.Should().Be(ProviderErrors.InvalidExtra);
        provider.Extras.Should().BeEmpty();
    }

    [Fact]
    public void ChangeExtras_ShouldFail_WhenNamesRepeatInAnotherCase()
    {
        // Arrange
        Provider provider = Create().Value;

        // Act
        Result result = provider.ChangeExtras(
            [new ExtraText(null, "Torta", null, 5000m), new ExtraText(null, " TORTA ", "2 kg", 6000m)],
            UtcNow);

        // Assert
        result.Error.Should().Be(ProviderErrors.InvalidExtra);
        provider.Extras.Should().BeEmpty();
    }

    [Fact]
    public void ChangeExtras_ShouldFail_WhenAnIdIsUnknown()
    {
        // Arrange
        Provider provider = Create().Value;

        // Act
        Result result = provider.ChangeExtras([new ExtraText(Guid.CreateVersion7(), "Torta", null, 5000m)], UtcNow);

        // Assert
        result.Error.Should().Be(ProviderErrors.UnknownExtra);
        provider.Extras.Should().BeEmpty();
    }

    [Fact]
    public void ChangeExtras_ShouldFailAndChangeNothing_WhenAnIdIsSentTwice()
    {
        // Arrange
        Provider provider = Create().Value;
        provider.ChangeExtras([new ExtraText(null, "Torta", null, 5000m)], UtcNow);
        Guid id = provider.Extras.Single().Id;

        // Act
        Result result = provider.ChangeExtras(
            [new ExtraText(id, "Torta", null, 5000m), new ExtraText(id, "Baloni", null, 2500m)],
            UtcNow);

        // Assert
        result.Error.Should().Be(ProviderErrors.UnknownExtra);
        provider.Extras.Should().ContainSingle().Which.Name.Should().Be("Torta");
    }

    [Theory]
    [InlineData(ProviderCategory.Catering)]
    [InlineData(ProviderCategory.Cakes)]
    public void ChangeExtras_ShouldSucceed_ForAnyCategory(ProviderCategory category)
    {
        // Arrange
        Provider provider = Create(category: category).Value;

        // Act
        Result result = provider.ChangeExtras([new ExtraText(null, "Dostava", null, 1500m)], UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void ChangeExtras_ShouldThrow_WhenExtrasAreNull()
    {
        // Arrange
        Provider provider = Create().Value;

        // Act
        Action act = () => provider.ChangeExtras(null!, UtcNow);

        // Assert
        act.Should().Throw<ArgumentNullException>();
    }

    [Fact]
    public void Create_ShouldLeaveAmenitiesEmpty()
    {
        // Act
        Result<Provider> result = Create();

        // Assert
        result.Value.Amenities.Should().BeEmpty();
    }

    [Fact]
    public void ChangeAmenities_ShouldSetAmenitiesAndUpdatedAt_WhenProviderIsAVenue()
    {
        // Arrange
        Provider provider = Create().Value;
        DateTime later = UtcNow.AddMinutes(5);

        // Act
        Result result = provider.ChangeAmenities([Parking, Trampoline], later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Amenities.Select(a => a.AmenityId).Should().BeEquivalentTo([Parking.Id, Trampoline.Id]);
        provider.Amenities.Should().AllSatisfy(a => a.ProviderId.Should().Be(provider.Id));
        provider.UpdatedAtUtc.Should().Be(later);
    }

    [Fact]
    public void ChangeAmenities_ShouldAddRemoveAndKeep_WhenSetChanges()
    {
        // Arrange
        Provider provider = Create().Value;
        provider.ChangeAmenities([Parking, Trampoline], UtcNow);
        ProviderAmenity kept = provider.Amenities.Single(a => a.AmenityId == Parking.Id);

        // Act
        provider.ChangeAmenities([Parking, BallPit], UtcNow.AddMinutes(5));

        // Assert
        provider.Amenities.Select(a => a.AmenityId).Should().BeEquivalentTo([Parking.Id, BallPit.Id]);
        provider.Amenities.Should().Contain(a => ReferenceEquals(a, kept));
    }

    [Fact]
    public void ChangeAmenities_ShouldLeaveUpdatedAt_WhenSetIsTheSame()
    {
        // Arrange
        Provider provider = Create().Value;
        DateTime first = UtcNow.AddMinutes(5);
        provider.ChangeAmenities([Parking, Trampoline], first);

        // Act
        Result result = provider.ChangeAmenities([Trampoline, Parking], first.AddMinutes(5));

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.UpdatedAtUtc.Should().Be(first);
    }

    [Fact]
    public void ChangeAmenities_ShouldClearAmenities_WhenCollectionIsEmpty()
    {
        // Arrange
        Provider provider = Create().Value;
        provider.ChangeAmenities([Parking], UtcNow);
        DateTime later = UtcNow.AddMinutes(5);

        // Act
        provider.ChangeAmenities([], later);

        // Assert
        provider.Amenities.Should().BeEmpty();
        provider.UpdatedAtUtc.Should().Be(later);
    }

    [Fact]
    public void ChangeAmenities_ShouldStoreOnce_WhenAmenityIsGivenTwice()
    {
        // Arrange
        Provider provider = Create().Value;

        // Act
        provider.ChangeAmenities([Parking, Parking], UtcNow);

        // Assert
        provider.Amenities.Should().ContainSingle().Which.AmenityId.Should().Be(Parking.Id);
    }

    [Theory]
    [InlineData(ProviderCategory.Catering)]
    [InlineData(ProviderCategory.Cakes)]
    public void ChangeAmenities_ShouldFail_WhenProviderIsNotAVenue(ProviderCategory category)
    {
        // Arrange
        Provider provider = Create(category: category).Value;

        // Act
        Result result = provider.ChangeAmenities([Parking], UtcNow.AddMinutes(5));

        // Assert
        result.Error.Should().Be(ProviderErrors.AmenitiesNotForCategory);
        provider.Amenities.Should().BeEmpty();
        provider.UpdatedAtUtc.Should().Be(UtcNow);
    }

    [Fact]
    public void ChangeAmenities_ShouldThrow_WhenAmenitiesAreNull()
    {
        // Arrange
        Provider provider = Create().Value;

        // Act
        Action act = () => provider.ChangeAmenities(null!, UtcNow);

        // Assert
        act.Should().Throw<ArgumentNullException>();
    }

    [Fact]
    public void ChangeBasicInfo_ShouldReplaceBasicInfo_WhenInputIsValid()
    {
        // Arrange
        Provider provider = Create(district: Liman, cityHasDistricts: true).Value;
        Guid otherCityId = Guid.CreateVersion7();
        GeoCoordinate otherLocation = GeoCoordinate.Create(44.8125, 20.4612).Value;
        DateTime later = UtcNow.AddMinutes(5);

        // Act
        Result result = provider.ChangeBasicInfo(
            "  Kockica ", " Igraonica ", " Knez Mihailova 5 ", otherCityId, null, cityHasDistricts: false,
            otherLocation, Phone, requiresReview: false, later);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Name.Should().Be("Kockica");
        provider.Description.Should().Be("Igraonica");
        provider.Address.Should().Be("Knez Mihailova 5");
        provider.CityId.Should().Be(otherCityId);
        provider.DistrictId.Should().BeNull();
        provider.Location.Should().Be(otherLocation);
        provider.Phone.Should().Be(Phone);
        provider.UpdatedAtUtc.Should().Be(later);
        provider.CreatedAtUtc.Should().Be(UtcNow);
    }

    [Fact]
    public void ChangeBasicInfo_ShouldKeepSlugCategoryAndStatus_WhenNameChanges()
    {
        // Arrange
        Provider provider = Create().Value;

        // Act
        Result result = provider.ChangeBasicInfo(
            "Sasvim drugo ime", null, "Bulevar oslobođenja 1", CityId, null, cityHasDistricts: false, Location, null, requiresReview: false, UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Slug.Should().Be("igraonica-zeka");
        provider.Category.Should().Be(ProviderCategory.Venue);
        provider.Status.Should().Be(ProviderStatus.Draft);
        provider.IsClaimed.Should().BeFalse();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    public void ChangeBasicInfo_ShouldClearDescriptionAndPhone_WhenTheyAreBlank(string? description)
    {
        // Arrange
        Provider provider = Create(phone: Phone).Value;

        // Act
        Result result = provider.ChangeBasicInfo(
            "Igraonica Zeka", description, "Bulevar oslobođenja 1", CityId, null, cityHasDistricts: false, Location, null, requiresReview: false, UtcNow);

        // Assert
        result.IsSuccess.Should().BeTrue();
        provider.Description.Should().BeNull();
        provider.Phone.Should().BeNull();
    }

    public static TheoryData<string, string?, string, bool, double, Error> InvalidBasicInfo => new()
    {
        { "  ", null, "Adresa 1", false, 45.2389, ProviderErrors.NameRequired },
        { new string('a', Provider.NameMaxLength + 1), null, "Adresa 1", false, 45.2389, ProviderErrors.NameTooLong },
        { "Zeka", new string('a', Provider.DescriptionMaxLength + 1), "Adresa 1", false, 45.2389, ProviderErrors.DescriptionTooLong },
        { "Zeka", null, " ", false, 45.2389, ProviderErrors.AddressRequired },
        { "Zeka", null, new string('a', Provider.AddressMaxLength + 1), false, 45.2389, ProviderErrors.AddressTooLong },
        { "Zeka", null, "Adresa 1", true, 45.2389, ProviderErrors.DistrictRequired },
        { "Zeka", null, "Adresa 1", false, 47.4979, ProviderErrors.LocationOutsideSerbia }
    };

    [Theory]
    [MemberData(nameof(InvalidBasicInfo))]
    public void ChangeBasicInfo_ShouldFailAndChangeNothing_WhenInputIsInvalid(
        string name, string? description, string address, bool cityHasDistricts, double latitude, Error expected)
    {
        // Arrange
        Provider provider = Create().Value;
        GeoCoordinate location = GeoCoordinate.Create(latitude, 19.8441).Value;

        // Act
        Result result = provider.ChangeBasicInfo(
            name, description, address, CityId, null, cityHasDistricts, location, null, requiresReview: false, UtcNow.AddMinutes(5));

        // Assert
        result.Error.Should().Be(expected);
        provider.Name.Should().Be("Igraonica Zeka");
        provider.Address.Should().Be("Bulevar oslobođenja 1");
        provider.UpdatedAtUtc.Should().Be(UtcNow);
    }

    [Fact]
    public void ChangeBasicInfo_ShouldFail_WhenDistrictIsInAnotherCity()
    {
        // Arrange
        Provider provider = Create().Value;

        // Act
        Result result = provider.ChangeBasicInfo(
            "Igraonica Zeka", null, "Bulevar oslobođenja 1", Guid.CreateVersion7(), Liman, cityHasDistricts: true, Location, null, requiresReview: false, UtcNow);

        // Assert
        result.Error.Should().Be(ProviderErrors.DistrictNotInCity);
        provider.CityId.Should().Be(CityId);
    }

    private static Amenity CreateAmenity(string slug) =>
        Amenity.Create(slug, LocalizedText.Create(slug).Value, 1, isSearchFilter: false).Value;

    private static VenueDetails CreateVenueDetails() =>
        VenueDetails.Create(30, null, 3, 10).Value;

    private static VenueAnswers CreateVenueAnswers() =>
        VenueAnswers.Create(
            BringOwnRule.WithFee, 500, BringOwnRule.Free, null, PartyPrivacy.Private, "Javite nam", true, null, null).Value;

    private static Result<Provider> Create(
        string? slug = "igraonica-zeka",
        string? name = "Igraonica Zeka",
        ProviderCategory category = ProviderCategory.Venue,
        string? description = "Rođendani za decu",
        string? address = "Bulevar oslobođenja 1",
        District? district = null,
        bool cityHasDistricts = false,
        GeoCoordinate? location = null,
        PhoneNumber? phone = null,
        bool isClaimed = false) =>
        Provider.Create(
            slug!, name!, category, description, address!, CityId, district, cityHasDistricts,
            location ?? Location, phone, isClaimed, UtcNow);
}
