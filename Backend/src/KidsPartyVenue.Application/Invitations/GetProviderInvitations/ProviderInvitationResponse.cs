using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Invitations.GetProviderInvitations;

public sealed record ProviderInvitationResponse
{
    public Guid Id { get; init; }

    /// <summary>Null when the link was sent by hand.</summary>
    public string? Email { get; init; }

    public Language Language { get; init; }
    public InvitationStatus Status { get; init; }
    public DateTime CreatedAtUtc { get; init; }
    public DateTime ExpiresAtUtc { get; init; }
    public DateTime? OpenedAtUtc { get; init; }

    /// <summary>When it was revoked or replaced; also set on an expired one that was replaced.</summary>
    public DateTime? RevokedAtUtc { get; init; }

    public DateTime? ClaimedAtUtc { get; init; }
}
