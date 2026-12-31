namespace KidsPartyVenue.Application.Invitations.OpenInvitation;

/// <summary>What the owner sees of the profile before taking it over.</summary>
public sealed record InvitedProfileResponse
{
    public string Address { get; init; } = string.Empty;
    public string CityName { get; init; } = string.Empty;

    /// <summary>Null in a city without districts.</summary>
    public string? DistrictName { get; init; }

    /// <summary>Null until the venue details are filled in.</summary>
    public int? MaxChildren { get; init; }

    public int OfferingCount { get; init; }

    /// <summary>The first approved photo, 800 pixels wide; null without photos.</summary>
    public string? CoverUrl { get; init; }

    /// <summary>Photos waiting for the admin aren't counted.</summary>
    public int PhotoCount { get; init; }
}
