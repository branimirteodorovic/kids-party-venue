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

    /// <summary>Set when the owner renamed the published profile and an admin hasn't checked it yet; the new name is live.</summary>
    public DateTime? ModerationRequestedAtUtc { get; init; }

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
