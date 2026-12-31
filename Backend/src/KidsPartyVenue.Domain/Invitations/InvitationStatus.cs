namespace KidsPartyVenue.Domain.Invitations;

/// <summary>Worked out from an invitation's times, never stored.</summary>
public enum InvitationStatus
{
    Sent,
    Opened,
    Expired,
    Revoked,
    Claimed
}
