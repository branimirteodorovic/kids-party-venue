using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Domain.Invitations;

/// <summary>
/// A link that lets the owner of an unclaimed profile take it over. A profile has at most one that works.
/// </summary>
public sealed class ProviderInvitation : Entity
{
    public const int EmailMaxLength = 256;
    public const int ValidDays = 7;

    private ProviderInvitation()
    {
    }

    public Guid Id { get; private set; }

    public Guid ProviderId { get; private set; }

    /// <summary>The token itself is only in the link.</summary>
    public string TokenHash { get; private set; } = string.Empty;

    /// <summary>Null when the admin sends the link by hand.</summary>
    public string? Email { get; private set; }

    public Language Language { get; private set; }

    public Guid InvitedByUserId { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }

    public DateTime ExpiresAtUtc { get; private set; }

    /// <summary>When the link was first opened, even if it had expired by then.</summary>
    public DateTime? OpenedAtUtc { get; private set; }

    /// <summary>When an admin revoked it or a newer invitation replaced it.</summary>
    public DateTime? RevokedAtUtc { get; private set; }

    public static Result<ProviderInvitation> Create(
        Guid providerId, string tokenHash, string? email, Language language, Guid invitedByUserId, DateTime utcNow)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(tokenHash);

        string? trimmedEmail = email?.Trim();
        if (trimmedEmail?.Length is 0 or > EmailMaxLength)
        {
            return Result.Failure<ProviderInvitation>(InvitationErrors.InvalidEmail);
        }

        if (!Enum.IsDefined(language))
        {
            return Result.Failure<ProviderInvitation>(LocalizationErrors.UnsupportedLanguage);
        }

        return new ProviderInvitation
        {
            Id = Guid.CreateVersion7(),
            ProviderId = providerId,
            TokenHash = tokenHash,
            Email = trimmedEmail,
            Language = language,
            InvitedByUserId = invitedByUserId,
            CreatedAtUtc = utcNow,
            ExpiresAtUtc = utcNow.AddDays(ValidDays)
        };
    }

    /// <summary>An invitation that expired before it was revoked or replaced stays expired.</summary>
    public static InvitationStatus GetStatus(
        DateTime expiresAtUtc, DateTime? openedAtUtc, DateTime? revokedAtUtc, DateTime utcNow)
    {
        if (expiresAtUtc <= (revokedAtUtc ?? utcNow))
        {
            return InvitationStatus.Expired;
        }

        if (revokedAtUtc is not null)
        {
            return InvitationStatus.Revoked;
        }

        return openedAtUtc is null ? InvitationStatus.Sent : InvitationStatus.Opened;
    }

    public InvitationStatus GetStatus(DateTime utcNow) => GetStatus(ExpiresAtUtc, OpenedAtUtc, RevokedAtUtc, utcNow);

    /// <summary>Records the first opening. A revoked or replaced link counts as unknown, even if it had expired before.</summary>
    public Result Open(DateTime utcNow)
    {
        if (RevokedAtUtc is not null)
        {
            return Result.Failure(InvitationErrors.InvalidToken);
        }

        OpenedAtUtc ??= utcNow;

        return Result.Success();
    }

    public Result Revoke(DateTime utcNow)
    {
        if (GetStatus(utcNow) is InvitationStatus.Revoked or InvitationStatus.Expired)
        {
            return Result.Failure(InvitationErrors.NotActive);
        }

        RevokedAtUtc = utcNow;

        return Result.Success();
    }

    /// <summary>Makes room for a newer invitation, also when this one has expired.</summary>
    public void Replace(DateTime utcNow) => RevokedAtUtc ??= utcNow;
}
