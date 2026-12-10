using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.GetMyProviders;

public sealed record MyProviderResponse
{
    public Guid Id { get; init; }
    public string Slug { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public ProviderStatus Status { get; init; }

    /// <summary>True while an admin has hidden or blocked the profile.</summary>
    public bool IsHidden { get; init; }

    /// <summary>True while an admin has blocked the profile; a blocked profile is hidden as well.</summary>
    public bool IsBlocked { get; init; }

    public ProviderMemberRole Role { get; init; }
}
