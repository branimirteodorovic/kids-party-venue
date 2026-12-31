using KidsPartyVenue.Domain.Amenities;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Cities;
using KidsPartyVenue.Domain.Geography;
using KidsPartyVenue.Domain.Phones;
using KidsPartyVenue.Domain.Slugs;
using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.Domain.Providers;

/// <summary>
/// A business parents book a party with, such as a venue. Created as a Draft, by an admin (unclaimed) or by its owner.
/// </summary>
public sealed class Provider : Entity
{
    public const int NameMaxLength = 150;
    public const int AddressMaxLength = 200;
    public const int DescriptionMaxLength = 5000;
    public const int ReviewNotesMaxLength = 2000;
    public const int HiddenReasonMaxLength = 1000;
    public const int ReturnCommentMaxLength = 2000;
    public const int AreaLabelMaxLength = 60;
    public const int NoteMaxLength = 200;
    public const int TourUrlMaxLength = 500;

    private readonly List<ProviderAmenity> _amenities = [];
    private readonly List<ProviderMember> _members = [];
    private readonly List<ProviderQuestion> _questions = [];
    private readonly List<ProviderHighlight> _highlights = [];
    private readonly List<ProviderExtra> _extras = [];
    private readonly List<ProviderMedia> _media = [];

    private Provider()
    {
    }

    public Guid Id { get; private set; }

    public string Slug { get; private set; } = string.Empty;

    public string Name { get; private set; } = string.Empty;

    public ProviderCategory Category { get; private set; }

    /// <summary>Written by the provider in any language and shown as written.</summary>
    public string? Description { get; private set; }

    /// <summary>The street and number, without the city.</summary>
    public string Address { get; private set; } = string.Empty;

    public Guid CityId { get; private set; }

    /// <summary>Required in a city that has districts when the place is set; null in a city without any.</summary>
    public Guid? DistrictId { get; private set; }

    public GeoCoordinate Location { get; private set; } = null!;

    public PhoneNumber? Phone { get; private set; }

    /// <summary>The area as locals call it ("Liman 2"); the page falls back to the district's name.</summary>
    public string? AreaLabel { get; private set; }

    /// <summary>How to get there by public transport.</summary>
    public string? TransitNote { get; private set; }

    /// <summary>Where guests park, in the owner's words; the parking amenity is the search filter.</summary>
    public string? ParkingNote { get; private set; }

    /// <summary>An absolute https link to a 360° tour.</summary>
    public string? TourUrl { get; private set; }

    /// <summary>Short lines on the profile, ordered by position; empty until the owner adds some.</summary>
    public IReadOnlyCollection<ProviderHighlight> Highlights => _highlights;

    /// <summary>Paid add-ons a parent can tick next to any offering, ordered by position; empty until the owner adds some.</summary>
    public IReadOnlyCollection<ProviderExtra> Extras => _extras;

    /// <summary>The photos, ordered by position, the ones waiting for the admin included; the first is the cover.</summary>
    public IReadOnlyCollection<ProviderMedia> Media => _media;

    /// <summary>Null until the provider sets its terms; required before review.</summary>
    public BookingPolicy? BookingPolicy { get; private set; }

    /// <summary>Venues only; null until the venue sets them, and required before review.</summary>
    public VenueDetails? VenueDetails { get; private set; }

    /// <summary>Venues only; null while nothing is answered, and not required before review.</summary>
    public VenueAnswers? VenueAnswers { get; private set; }

    /// <summary>The owner's own questions for parents, ordered by position; empty until they add some.</summary>
    public IReadOnlyCollection<ProviderQuestion> Questions => _questions;

    /// <summary>Venues only until P2.11; empty until the provider marks some.</summary>
    public IReadOnlyCollection<ProviderAmenity> Amenities => _amenities;

    /// <summary>The users who run the profile; empty while it is unclaimed, and never without an owner once claimed.</summary>
    public IReadOnlyCollection<ProviderMember> Members => _members;

    public ProviderStatus Status { get; private set; }

    /// <summary>When an owner took over the profile; null while it is unclaimed.</summary>
    public DateTime? ClaimedAtUtc { get; private set; }

    /// <summary>Set while an admin has hidden or blocked the profile. The review status stays as it was.</summary>
    public DateTime? HiddenAtUtc { get; private set; }

    /// <summary>Why the admin hid or blocked the profile, shown to its owner; set exactly while it is hidden.</summary>
    public string? HiddenReason { get; private set; }

    /// <summary>A blocked profile is hidden and can't be submitted for review until the admin restores it.</summary>
    public bool IsBlocked { get; private set; }

    /// <summary>What the admin asked to change at the last review; cleared when the profile is approved.</summary>
    public string? ReviewNotes { get; private set; }

    /// <summary>When the profile was last submitted for review.</summary>
    public DateTime? SubmittedAtUtc { get; private set; }

    /// <summary>When an admin last approved the profile or asked for changes.</summary>
    public DateTime? ReviewedAtUtc { get; private set; }

    /// <summary>The owner's new name for the published profile, waiting for the admin; null when the name isn't changing.</summary>
    public string? PendingName { get; private set; }

    /// <summary>The owner's new description, waiting for the admin; null also when it is being removed.</summary>
    public string? PendingDescription { get; private set; }

    /// <summary>
    /// True while a new description waits for the admin, so a removed description (null) can be told from no change.
    /// </summary>
    public bool PendingDescriptionSet { get; private set; }

    /// <summary>When the owner last changed the texts or photos waiting for the admin; null when nothing is waiting.</summary>
    public DateTime? ChangesSubmittedAtUtc { get; private set; }

    /// <summary>When the admin returned the waiting changes to the owner; they stay as the owner's draft until changed.</summary>
    public DateTime? ChangesReturnedAtUtc { get; private set; }

    /// <summary>What the admin asked to fix in the returned changes; set exactly while they are returned.</summary>
    public string? ChangesReturnComment { get; private set; }

    public bool HasPendingChanges => PendingName is not null || PendingDescriptionSet || _media.Exists(m => m.IsPending);

    public DateTime CreatedAtUtc { get; private set; }

    public DateTime UpdatedAtUtc { get; private set; }

    public bool IsClaimed => ClaimedAtUtc is not null;

    public static Result<Provider> Create(
        string slug,
        string name,
        ProviderCategory category,
        string? description,
        string address,
        Guid cityId,
        District? district,
        bool cityHasDistricts,
        GeoCoordinate location,
        PhoneNumber? phone,
        bool isClaimed,
        DateTime utcNow)
    {
        if (!UrlSlug.IsValid(slug))
        {
            return Result.Failure<Provider>(ProviderErrors.InvalidSlug);
        }

        if (ProviderSlug.IsReserved(slug))
        {
            return Result.Failure<Provider>(ProviderErrors.ReservedSlug);
        }

        if (!Enum.IsDefined(category))
        {
            return Result.Failure<Provider>(ProviderErrors.UnknownCategory);
        }

        Result<BasicInfo> basicInfo = CheckBasicInfo(name, description, address, cityId, district, cityHasDistricts, location);
        if (basicInfo.IsFailure)
        {
            return Result.Failure<Provider>(basicInfo.Error);
        }

        return new Provider
        {
            Id = Guid.CreateVersion7(),
            Slug = slug,
            Name = basicInfo.Value.Name,
            Category = category,
            Description = basicInfo.Value.Description,
            Address = basicInfo.Value.Address,
            CityId = cityId,
            DistrictId = district?.Id,
            Location = location,
            Phone = phone,
            Status = ProviderStatus.Draft,
            ClaimedAtUtc = isClaimed ? utcNow : null,
            CreatedAtUtc = utcNow,
            UpdatedAtUtc = utcNow
        };
    }

    /// <summary>
    /// Replaces the name, description and place, with the same checks as <see cref="Create"/>. The slug stays as it
    /// was (1.4), even when the name or the city changes. When <paramref name="requiresReview"/> is set (the editor is
    /// a member, not an admin) on a published profile, a new name or description waits for the admin instead of going
    /// live, and sending the live value back withdraws it; the place and phone go live either way.
    /// </summary>
    public Result ChangeBasicInfo(
        string name,
        string? description,
        string address,
        Guid cityId,
        District? district,
        bool cityHasDistricts,
        GeoCoordinate location,
        PhoneNumber? phone,
        bool requiresReview,
        DateTime utcNow)
    {
        if (Status == ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.InReview);
        }

        Result<BasicInfo> basicInfo = CheckBasicInfo(name, description, address, cityId, district, cityHasDistricts, location);
        if (basicInfo.IsFailure)
        {
            return Result.Failure(basicInfo.Error);
        }

        if (requiresReview && Status == ProviderStatus.Published)
        {
            HoldForReview(basicInfo.Value.Name, basicInfo.Value.Description, utcNow);
        }
        else
        {
            // An admin's own edit goes live and leaves the owner's waiting texts for the admin to decide on
            Name = basicInfo.Value.Name;
            Description = basicInfo.Value.Description;
        }

        Address = basicInfo.Value.Address;
        CityId = cityId;
        DistrictId = district?.Id;
        Location = location;
        Phone = phone;
        UpdatedAtUtc = utcNow;

        return Result.Success();
    }

    /// <summary>
    /// Replaces the area label, the transit and parking notes and the tour link. Each is trimmed, blank becomes null, and
    /// the tour link must be an absolute https URL. Saved together with the basic info.
    /// </summary>
    public Result ChangeProfileFacts(
        string? areaLabel, string? transitNote, string? parkingNote, string? tourUrl, DateTime utcNow)
    {
        if (Status == ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.InReview);
        }

        string? area = TrimToNull(areaLabel);
        if (area?.Length > AreaLabelMaxLength)
        {
            return Result.Failure(ProviderErrors.AreaLabelTooLong);
        }

        string? transit = TrimToNull(transitNote);
        string? parking = TrimToNull(parkingNote);
        if (transit?.Length > NoteMaxLength || parking?.Length > NoteMaxLength)
        {
            return Result.Failure(ProviderErrors.NoteTooLong);
        }

        string? tour = TrimToNull(tourUrl);
        if (tour is not null && !IsHttpsUrl(tour))
        {
            return Result.Failure(ProviderErrors.InvalidTourUrl);
        }

        AreaLabel = area;
        TransitNote = transit;
        ParkingNote = parking;
        TourUrl = tour;
        UpdatedAtUtc = utcNow;

        return Result.Success();
    }

    /// <summary>
    /// Replaces the highlights, trimmed and in the order given; rows at the same position are updated in place. Any
    /// category can have them.
    /// </summary>
    public Result ChangeHighlights(IReadOnlyList<HighlightText> highlights, DateTime utcNow)
    {
        ArgumentNullException.ThrowIfNull(highlights);

        if (Status == ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.InReview);
        }

        if (highlights.Count > ProviderHighlight.MaxCount)
        {
            return Result.Failure(ProviderErrors.TooManyHighlights);
        }

        List<HighlightText> trimmed = [];
        foreach (HighlightText highlight in highlights)
        {
            string icon = highlight?.Icon?.Trim() ?? string.Empty;
            string title = highlight?.Title?.Trim() ?? string.Empty;
            string? note = TrimToNull(highlight?.Note);
            if (!IsIconName(icon)
                || title.Length is 0 or > ProviderHighlight.TitleMaxLength
                || note?.Length > ProviderHighlight.NoteMaxLength)
            {
                return Result.Failure(ProviderErrors.InvalidHighlight);
            }

            trimmed.Add(new HighlightText(icon, title, note));
        }

        _highlights.RemoveAll(h => h.Position >= trimmed.Count);
        for (int position = 0; position < trimmed.Count; position++)
        {
            ProviderHighlight? existing = _highlights.Find(h => h.Position == position);
            if (existing is null)
            {
                _highlights.Add(ProviderHighlight.Create(Id, position, trimmed[position]));
            }
            else
            {
                existing.Change(trimmed[position]);
            }
        }

        _highlights.Sort((a, b) => a.Position.CompareTo(b.Position));
        UpdatedAtUtc = utcNow;

        return Result.Success();
    }

    /// <summary>
    /// Replaces the extras, trimmed and in the order given. Extras sent with their ID keep it; those without one are new,
    /// and those left out are removed. Any category can have them.
    /// </summary>
    public Result ChangeExtras(IReadOnlyList<ExtraText> extras, DateTime utcNow)
    {
        ArgumentNullException.ThrowIfNull(extras);

        if (Status == ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.InReview);
        }

        if (extras.Count > ProviderExtra.MaxCount)
        {
            return Result.Failure(ProviderErrors.TooManyExtras);
        }

        List<ExtraText> trimmed = [];
        foreach (ExtraText? extra in extras)
        {
            string name = extra?.Name?.Trim() ?? string.Empty;
            string? note = TrimToNull(extra?.Note);
            if (extra is null
                || name.Length is 0 or > ProviderExtra.NameMaxLength
                || note?.Length > ProviderExtra.NoteMaxLength
                || extra.Price < 1
                || extra.Price > ProviderExtra.MaxPrice
                || decimal.Truncate(extra.Price) != extra.Price
                || trimmed.Any(t => string.Equals(t.Name, name, StringComparison.OrdinalIgnoreCase)))
            {
                return Result.Failure(ProviderErrors.InvalidExtra);
            }

            if (extra.Id is { } id && (_extras.All(e => e.Id != id) || trimmed.Any(t => t.Id == id)))
            {
                return Result.Failure(ProviderErrors.UnknownExtra);
            }

            trimmed.Add(extra with { Name = name, Note = note });
        }

        _extras.RemoveAll(e => trimmed.All(t => t.Id != e.Id));
        for (int position = 0; position < trimmed.Count; position++)
        {
            ExtraText text = trimmed[position];
            ProviderExtra? existing = text.Id is { } id ? _extras.Find(e => e.Id == id) : null;
            if (existing is null)
            {
                _extras.Add(ProviderExtra.Create(Id, position, text));
            }
            else
            {
                existing.Change(position, text);
            }
        }

        _extras.Sort((a, b) => a.Position.CompareTo(b.Position));
        UpdatedAtUtc = utcNow;

        return Result.Success();
    }

    /// <summary>
    /// Adds a photo whose files are already stored under <paramref name="mediaId"/>, at the end. When
    /// <paramref name="requiresReview"/> is set (a member uploads it, not an admin) on a published profile, it waits for
    /// the admin together with the name and description.
    /// </summary>
    public Result<ProviderMedia> AddMedia(Guid mediaId, int width, int height, bool requiresReview, DateTime utcNow)
    {
        Result allowed = CanAddMedia(Status, _media.Count);
        if (allowed.IsFailure)
        {
            return Result.Failure<ProviderMedia>(allowed.Error);
        }

        bool isPending = requiresReview && Status == ProviderStatus.Published;
        ProviderMedia media = ProviderMedia.Create(mediaId, Id, _media.Count, width, height, isPending, utcNow);
        _media.Add(media);
        if (isPending)
        {
            SubmitPendingChanges(utcNow);
        }

        UpdatedAtUtc = utcNow;

        return media;
    }

    /// <summary>Whether a profile in this state takes another photo, also asked before a photo is processed.</summary>
    public static Result CanAddMedia(ProviderStatus status, int mediaCount)
    {
        if (status == ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.InReview);
        }

        return mediaCount >= ProviderMedia.MaxCount ? Result.Failure(ProviderErrors.TooManyMedia) : Result.Success();
    }

    /// <summary>
    /// Sets the order and the captions of the photos, all of them sent once. Captions are trimmed and blank ones become
    /// null. Both go live at once, so a photo waiting for the admin keeps waiting.
    /// </summary>
    public Result ChangeMedia(IReadOnlyList<MediaCaption> media, DateTime utcNow)
    {
        ArgumentNullException.ThrowIfNull(media);

        if (Status == ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.InReview);
        }

        HashSet<Guid> ids = media.Select(m => m.Id).ToHashSet();
        if (media.Count != _media.Count || !ids.SetEquals(_media.Select(m => m.Id)))
        {
            return Result.Failure(ProviderErrors.MediaMismatch);
        }

        List<MediaCaption> trimmed = media.Select(m => m with { Caption = TrimToNull(m.Caption) }).ToList();
        if (trimmed.Exists(m => m.Caption?.Length > ProviderMedia.CaptionMaxLength))
        {
            return Result.Failure(ProviderErrors.MediaCaptionTooLong);
        }

        for (int position = 0; position < trimmed.Count; position++)
        {
            _media.Find(m => m.Id == trimmed[position].Id)!.Change(position, trimmed[position].Caption);
        }

        SortMedia();
        UpdatedAtUtc = utcNow;

        return Result.Success();
    }

    /// <summary>
    /// Removes a photo at once, a public one included, and closes the gap in the order. Its files are deleted by the
    /// handler of <see cref="ProviderMediaRemovedDomainEvent"/>.
    /// </summary>
    public Result RemoveMedia(Guid mediaId, DateTime utcNow)
    {
        if (Status == ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.InReview);
        }

        ProviderMedia? media = _media.Find(m => m.Id == mediaId);
        if (media is null)
        {
            return Result.Failure(ProviderErrors.MediaNotFound);
        }

        _media.Remove(media);
        SortMedia();
        for (int position = 0; position < _media.Count; position++)
        {
            _media[position].Move(position);
        }

        if (media.IsPending)
        {
            SubmitPendingChanges(utcNow);
        }

        UpdatedAtUtc = utcNow;
        Raise(new ProviderMediaRemovedDomainEvent(Id, mediaId, utcNow));

        return Result.Success();
    }

    public Result ChangeBookingPolicy(BookingPolicy policy, DateTime utcNow)
    {
        ArgumentNullException.ThrowIfNull(policy);

        if (Status == ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.InReview);
        }

        BookingPolicy = policy;
        UpdatedAtUtc = utcNow;

        return Result.Success();
    }

    public Result ChangeVenueDetails(VenueDetails details, DateTime utcNow)
    {
        ArgumentNullException.ThrowIfNull(details);

        if (Status == ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.InReview);
        }

        if (Category != ProviderCategory.Venue)
        {
            return Result.Failure(ProviderErrors.VenueDetailsNotForCategory);
        }

        VenueDetails = details;
        UpdatedAtUtc = utcNow;

        return Result.Success();
    }

    /// <summary>
    /// Replaces the answers to parents' questions and the owner's own questions. Answers with nothing answered are stored
    /// as null. The questions are trimmed and kept in the order given; rows at the same position are updated in place.
    /// </summary>
    public Result ChangeVenueAnswers(VenueAnswers answers, IReadOnlyList<QuestionAndAnswer> questions, DateTime utcNow)
    {
        ArgumentNullException.ThrowIfNull(answers);
        ArgumentNullException.ThrowIfNull(questions);

        if (Status == ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.InReview);
        }

        if (Category != ProviderCategory.Venue)
        {
            return Result.Failure(ProviderErrors.VenueAnswersNotForCategory);
        }

        if (questions.Count > ProviderQuestion.MaxCount)
        {
            return Result.Failure(ProviderErrors.TooManyQuestions);
        }

        List<QuestionAndAnswer> trimmed = [];
        foreach (QuestionAndAnswer question in questions)
        {
            string text = question?.Question?.Trim() ?? string.Empty;
            string answer = question?.Answer?.Trim() ?? string.Empty;
            if (text.Length is 0 or > ProviderQuestion.QuestionMaxLength
                || answer.Length is 0 or > ProviderQuestion.AnswerMaxLength)
            {
                return Result.Failure(ProviderErrors.InvalidQuestion);
            }

            trimmed.Add(new QuestionAndAnswer(text, answer));
        }

        VenueAnswers = answers.IsEmpty ? null : answers;

        _questions.RemoveAll(q => q.Position >= trimmed.Count);
        for (int position = 0; position < trimmed.Count; position++)
        {
            ProviderQuestion? existing = _questions.Find(q => q.Position == position);
            if (existing is null)
            {
                _questions.Add(ProviderQuestion.Create(Id, position, trimmed[position]));
            }
            else
            {
                existing.Change(trimmed[position]);
            }
        }

        _questions.Sort((a, b) => a.Position.CompareTo(b.Position));
        UpdatedAtUtc = utcNow;

        return Result.Success();
    }

    /// <summary>Replaces the set of amenities, keeping the ones that stay so their rows aren't deleted and inserted again.</summary>
    public Result ChangeAmenities(IReadOnlyCollection<Amenity> amenities, DateTime utcNow)
    {
        ArgumentNullException.ThrowIfNull(amenities);

        if (Status == ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.InReview);
        }

        if (Category != ProviderCategory.Venue)
        {
            return Result.Failure(ProviderErrors.AmenitiesNotForCategory);
        }

        HashSet<Guid> wanted = amenities.Select(a => a.Id).ToHashSet();
        int removed = _amenities.RemoveAll(a => !wanted.Contains(a.AmenityId));

        HashSet<Guid> kept = _amenities.Select(a => a.AmenityId).ToHashSet();
        List<Guid> added = wanted.Where(id => !kept.Contains(id)).ToList();
        _amenities.AddRange(added.Select(id => ProviderAmenity.Create(Id, id)));

        if (removed > 0 || added.Count > 0)
        {
            UpdatedAtUtc = utcNow;
        }

        return Result.Success();
    }

    /// <summary>
    /// Adds a user to the people who run the provider. It sets <see cref="UpdatedAtUtc"/>, so the row version moves and a
    /// concurrent membership change is caught.
    /// </summary>
    public Result AddMember(Guid userId, ProviderMemberRole role, DateTime utcNow)
    {
        if (!Enum.IsDefined(role))
        {
            return Result.Failure(ProviderErrors.UnknownMemberRole);
        }

        if (_members.Exists(m => m.UserId == userId))
        {
            return Result.Failure(ProviderErrors.AlreadyMember);
        }

        _members.Add(ProviderMember.Create(Id, userId, role, utcNow));
        UpdatedAtUtc = utcNow;

        return Result.Success();
    }

    /// <summary>The invited owner takes over an unclaimed profile. Its status and contents stay as they are.</summary>
    public Result Claim(Guid userId, DateTime utcNow)
    {
        if (IsClaimed)
        {
            return Result.Failure(ProviderErrors.AlreadyClaimed);
        }

        Result result = AddMember(userId, ProviderMemberRole.Owner, utcNow);
        if (result.IsFailure)
        {
            return result;
        }

        ClaimedAtUtc = utcNow;

        return Result.Success();
    }

    /// <summary>
    /// Removes a member, unless they are the only owner. It sets <see cref="UpdatedAtUtc"/>, so two owners removing each
    /// other at the same time can't both succeed and leave the provider without one.
    /// </summary>
    public Result RemoveMember(Guid userId, DateTime utcNow)
    {
        ProviderMember? member = _members.Find(m => m.UserId == userId);
        if (member is null)
        {
            return Result.Failure(ProviderErrors.MemberNotFound);
        }

        if (member.Role == ProviderMemberRole.Owner && _members.Count(m => m.Role == ProviderMemberRole.Owner) == 1)
        {
            return Result.Failure(ProviderErrors.LastOwner);
        }

        _members.Remove(member);
        UpdatedAtUtc = utcNow;

        return Result.Success();
    }

    /// <summary>
    /// Sends a draft, or a profile the admin sent back, to review. It must have a booking policy, venue details (for a
    /// venue), a phone, for a venue an active offering (1.15), and enough photos (3.3), checked in that order. Offerings
    /// and accounts live outside this aggregate, so the caller says what it found. The profile can't be edited until the
    /// admin decides.
    /// </summary>
    /// <param name="ownersUnconfirmed">The profile has owners, and none of them has confirmed their email (2.6b).</param>
    public Result SubmitForReview(bool ownersUnconfirmed, bool hasActiveOffering, DateTime utcNow)
    {
        if (IsBlocked)
        {
            return Result.Failure(ProviderErrors.Blocked);
        }

        if (Status is not (ProviderStatus.Draft or ProviderStatus.ChangesRequested))
        {
            return Result.Failure(ProviderErrors.NotSubmittable);
        }

        if (ownersUnconfirmed)
        {
            return Result.Failure(ProviderErrors.OwnerEmailNotConfirmed);
        }

        if (BookingPolicy is null)
        {
            return Result.Failure(ProviderErrors.BookingPolicyRequired);
        }

        if (Category == ProviderCategory.Venue && VenueDetails is null)
        {
            return Result.Failure(ProviderErrors.VenueDetailsRequired);
        }

        if (Phone is null)
        {
            return Result.Failure(ProviderErrors.PhoneRequired);
        }

        if (Category == ProviderCategory.Venue && !hasActiveOffering)
        {
            return Result.Failure(ProviderErrors.OfferingRequired);
        }

        if (_media.Count < ProviderMedia.MinCountForReview)
        {
            return Result.Failure(ProviderErrors.PhotosRequired);
        }

        Status = ProviderStatus.PendingReview;
        SubmittedAtUtc = utcNow;
        UpdatedAtUtc = utcNow;

        return Result.Success();
    }

    /// <summary>Publishes a profile waiting for review. Parents see it once its category is open in its city.</summary>
    public Result Approve(DateTime utcNow)
    {
        if (Status != ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.NotPendingReview);
        }

        Status = ProviderStatus.Published;
        ReviewNotes = null;
        ReviewedAtUtc = utcNow;
        UpdatedAtUtc = utcNow;
        Raise(new ProviderApprovedDomainEvent(Id, utcNow));

        return Result.Success();
    }

    /// <summary>Sends a profile waiting for review back to its owner with notes on what to change.</summary>
    public Result RequestChanges(string notes, DateTime utcNow)
    {
        if (Status != ProviderStatus.PendingReview)
        {
            return Result.Failure(ProviderErrors.NotPendingReview);
        }

        string trimmed = notes?.Trim() ?? string.Empty;
        if (trimmed.Length == 0)
        {
            return Result.Failure(ProviderErrors.ReviewNotesRequired);
        }

        if (trimmed.Length > ReviewNotesMaxLength)
        {
            return Result.Failure(ProviderErrors.ReviewNotesTooLong);
        }

        Status = ProviderStatus.ChangesRequested;
        ReviewNotes = trimmed;
        ReviewedAtUtc = utcNow;
        UpdatedAtUtc = utcNow;
        Raise(new ProviderChangesRequestedDomainEvent(Id, trimmed, utcNow));

        return Result.Success();
    }

    /// <summary>Takes a published profile off the public site while it is fixed, keeping its review status.</summary>
    public Result Hide(string reason, DateTime utcNow)
    {
        if (HiddenAtUtc is not null)
        {
            return Result.Failure(ProviderErrors.AlreadyHidden);
        }

        if (Status != ProviderStatus.Published)
        {
            return Result.Failure(ProviderErrors.NotPublished);
        }

        Result<string> checkedReason = CheckHiddenReason(reason);
        if (checkedReason.IsFailure)
        {
            return Result.Failure(checkedReason.Error);
        }

        HiddenAtUtc = utcNow;
        HiddenReason = checkedReason.Value;
        UpdatedAtUtc = utcNow;
        Raise(new ProviderHiddenDomainEvent(Id, checkedReason.Value, utcNow));

        return Result.Success();
    }

    /// <summary>
    /// Hides the profile in any status and stops it from being submitted for review. Blocking a hidden profile turns
    /// the hide into a block with the new reason.
    /// </summary>
    public Result Block(string reason, DateTime utcNow)
    {
        if (IsBlocked)
        {
            return Result.Failure(ProviderErrors.AlreadyBlocked);
        }

        Result<string> checkedReason = CheckHiddenReason(reason);
        if (checkedReason.IsFailure)
        {
            return Result.Failure(checkedReason.Error);
        }

        HiddenAtUtc = utcNow;
        HiddenReason = checkedReason.Value;
        IsBlocked = true;
        UpdatedAtUtc = utcNow;
        Raise(new ProviderBlockedDomainEvent(Id, checkedReason.Value, utcNow));

        return Result.Success();
    }

    /// <summary>Lifts a hide or a block in one step; a published profile is public again at once.</summary>
    public Result Restore(DateTime utcNow)
    {
        if (HiddenAtUtc is null)
        {
            return Result.Failure(ProviderErrors.NotHidden);
        }

        bool wasBlocked = IsBlocked;
        HiddenAtUtc = null;
        HiddenReason = null;
        IsBlocked = false;
        UpdatedAtUtc = utcNow;
        Raise(new ProviderRestoredDomainEvent(Id, wasBlocked, utcNow));

        return Result.Success();
    }

    /// <summary>Puts the owner's waiting name, description and photos live; the profile's status stays.</summary>
    public Result ApproveChanges(DateTime utcNow)
    {
        if (!HasPendingChanges || ChangesReturnedAtUtc is not null)
        {
            return Result.Failure(ProviderErrors.NoChangesToApprove);
        }

        if (PendingName is not null)
        {
            Name = PendingName;
        }

        if (PendingDescriptionSet)
        {
            Description = PendingDescription;
        }

        foreach (ProviderMedia media in _media)
        {
            media.Approve();
        }

        ClearPendingChanges();
        UpdatedAtUtc = utcNow;
        Raise(new ProviderPendingChangesApprovedDomainEvent(Id, utcNow));

        return Result.Success();
    }

    /// <summary>
    /// Sends the waiting name, description and photos back to the owner with a comment. They stay as the owner's draft,
    /// and the owner's next change to them sends them to the admin again.
    /// </summary>
    public Result ReturnChanges(string comment, DateTime utcNow)
    {
        if (!HasPendingChanges || ChangesReturnedAtUtc is not null)
        {
            return Result.Failure(ProviderErrors.NoChangesToReturn);
        }

        string trimmed = comment?.Trim() ?? string.Empty;
        if (trimmed.Length == 0)
        {
            return Result.Failure(ProviderErrors.ReturnCommentRequired);
        }

        if (trimmed.Length > ReturnCommentMaxLength)
        {
            return Result.Failure(ProviderErrors.ReturnCommentTooLong);
        }

        ChangesReturnedAtUtc = utcNow;
        ChangesReturnComment = trimmed;
        UpdatedAtUtc = utcNow;
        Raise(new ProviderPendingChangesReturnedDomainEvent(Id, trimmed, utcNow));

        return Result.Success();
    }

    // A field equal to its live value isn't waiting; only a different set goes (back) to the admin
    private void HoldForReview(string name, string? description, DateTime utcNow)
    {
        string? pendingName = name == Name ? null : name;
        bool descriptionSet = description != Description;
        string? pendingDescription = descriptionSet ? description : null;

        if (pendingName == PendingName
            && descriptionSet == PendingDescriptionSet
            && pendingDescription == PendingDescription)
        {
            return;
        }

        PendingName = pendingName;
        PendingDescriptionSet = descriptionSet;
        PendingDescription = pendingDescription;
        SubmitPendingChanges(utcNow);
    }

    // After any change to the waiting texts or photos: sends what is left to the admin (again), or ends the set
    private void SubmitPendingChanges(DateTime utcNow)
    {
        if (HasPendingChanges)
        {
            ChangesSubmittedAtUtc = utcNow;
            ChangesReturnedAtUtc = null;
            ChangesReturnComment = null;
        }
        else
        {
            ClearPendingChanges();
        }
    }

    // The photos carry their own flag, so none may be waiting when this is called
    private void ClearPendingChanges()
    {
        PendingName = null;
        PendingDescription = null;
        PendingDescriptionSet = false;
        ChangesSubmittedAtUtc = null;
        ChangesReturnedAtUtc = null;
        ChangesReturnComment = null;
    }

    // Loaded from the database in no particular order
    private void SortMedia() => _media.Sort((a, b) => a.Position.CompareTo(b.Position));

    private static Result<string> CheckHiddenReason(string reason)
    {
        string trimmed = reason?.Trim() ?? string.Empty;
        if (trimmed.Length == 0)
        {
            return Result.Failure<string>(ProviderErrors.HideReasonRequired);
        }

        if (trimmed.Length > HiddenReasonMaxLength)
        {
            return Result.Failure<string>(ProviderErrors.HideReasonTooLong);
        }

        return trimmed;
    }

    private static Result<BasicInfo> CheckBasicInfo(
        string name,
        string? description,
        string address,
        Guid cityId,
        District? district,
        bool cityHasDistricts,
        GeoCoordinate location)
    {
        string trimmedName = name?.Trim() ?? string.Empty;
        if (trimmedName.Length == 0)
        {
            return Result.Failure<BasicInfo>(ProviderErrors.NameRequired);
        }

        if (trimmedName.Length > NameMaxLength)
        {
            return Result.Failure<BasicInfo>(ProviderErrors.NameTooLong);
        }

        string? trimmedDescription = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        if (trimmedDescription?.Length > DescriptionMaxLength)
        {
            return Result.Failure<BasicInfo>(ProviderErrors.DescriptionTooLong);
        }

        string trimmedAddress = address?.Trim() ?? string.Empty;
        if (trimmedAddress.Length == 0)
        {
            return Result.Failure<BasicInfo>(ProviderErrors.AddressRequired);
        }

        if (trimmedAddress.Length > AddressMaxLength)
        {
            return Result.Failure<BasicInfo>(ProviderErrors.AddressTooLong);
        }

        if (district is not null && district.CityId != cityId)
        {
            return Result.Failure<BasicInfo>(ProviderErrors.DistrictNotInCity);
        }

        if (district is null && cityHasDistricts)
        {
            return Result.Failure<BasicInfo>(ProviderErrors.DistrictRequired);
        }

        // GeoCoordinate accepts swapped latitude and longitude; the bounding box doesn't
        if (!SerbiaBounds.Contains(location))
        {
            return Result.Failure<BasicInfo>(ProviderErrors.LocationOutsideSerbia);
        }

        return new BasicInfo(trimmedName, trimmedDescription, trimmedAddress);
    }

    private static string? TrimToNull(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();

    private static bool IsHttpsUrl(string url) =>
        url.Length <= TourUrlMaxLength
        && Uri.TryCreate(url, UriKind.Absolute, out Uri? uri)
        && uri.Scheme == Uri.UriSchemeHttps
        && uri.Host.Length > 0;

    // Lowercase letters and digits in groups joined by single hyphens, like "square-parking"
    private static bool IsIconName(string icon) =>
        icon.Length is > 0 and <= ProviderHighlight.IconMaxLength
        && icon[0] != '-'
        && icon[^1] != '-'
        && !icon.Contains("--", StringComparison.Ordinal)
        && icon.All(c => c is (>= 'a' and <= 'z') or (>= '0' and <= '9') or '-');

    private sealed record BasicInfo(string Name, string? Description, string Address);
}
