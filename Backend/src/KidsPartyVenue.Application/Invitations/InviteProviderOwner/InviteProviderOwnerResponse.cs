namespace KidsPartyVenue.Application.Invitations.InviteProviderOwner;

public sealed record InviteProviderOwnerResponse
{
    public Guid Id { get; init; }

    public DateTime ExpiresAtUtc { get; init; }

    /// <summary>Null when the link was emailed. It can't be read again later, because only its hash is stored.</summary>
    public string? Link { get; init; }
}
