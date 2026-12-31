using KidsPartyVenue.Application.Offerings;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.GetProviderForEditing;

public sealed record ProviderForEditingResponse
{
    public Guid Id { get; init; }
    public string Slug { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public ProviderCategory Category { get; init; }
    public string? Description { get; init; }
    public string Address { get; init; } = string.Empty;
    public Guid CityId { get; init; }
    public Guid? DistrictId { get; init; }
    public double Latitude { get; init; }
    public double Longitude { get; init; }
    public string? Phone { get; init; }

    /// <summary>"Liman 2"; null when the owner hasn't set one.</summary>
    public string? AreaLabel { get; init; }

    public string? TransitNote { get; init; }
    public string? ParkingNote { get; init; }

    /// <summary>An https link to a 360° tour.</summary>
    public string? TourUrl { get; init; }

    /// <summary>Short lines about the place, in order.</summary>
    public List<HighlightResponse> Highlights { get; init; } = [];

    /// <summary>The active offerings, in order.</summary>
    public List<OfferingResponse> Offerings { get; init; } = [];

    /// <summary>Paid add-ons a parent can tick next to any offering, in order.</summary>
    public List<ExtraResponse> Extras { get; init; } = [];

    /// <summary>Every photo in order, the ones waiting for the admin included; the first is the cover.</summary>
    public List<EditorMediaResponse> Media { get; init; } = [];

    public ProviderStatus Status { get; init; }
    public bool IsClaimed { get; init; }

    /// <summary>What the admin asked to change at the last review; null once approved.</summary>
    public string? ReviewNotes { get; init; }

    public DateTime? SubmittedAtUtc { get; init; }
    public DateTime? ReviewedAtUtc { get; init; }

    /// <summary>Set while an admin has hidden or blocked the profile, together with the reason.</summary>
    public DateTime? HiddenAtUtc { get; init; }

    public string? HiddenReason { get; init; }

    /// <summary>True while the profile is blocked: it is hidden and can't be submitted for review.</summary>
    public bool IsBlocked { get; init; }

    /// <summary>
    /// The owner's new name, description and photos for the published profile, waiting for the admin or returned with a
    /// comment; null when there are none. <see cref="Name"/> and <see cref="Description"/> stay the live ones, and the
    /// new photos are in <see cref="Media"/>, marked as pending.
    /// </summary>
    public PendingChangesResponse? PendingChanges { get; init; }

    /// <summary>Null until the provider sets its terms.</summary>
    public BookingPolicyResponse? BookingPolicy { get; init; }

    /// <summary>Null until the venue sets them.</summary>
    public VenueDetailsResponse? VenueDetails { get; init; }

    /// <summary>Null while the venue has answered none of parents' questions.</summary>
    public VenueAnswersResponse? VenueAnswers { get; init; }

    /// <summary>The owner's own questions, in order.</summary>
    public List<QuestionResponse> Questions { get; init; } = [];

    public List<Guid> AmenityIds { get; init; } = [];

    public uint Version { get; init; }
}
