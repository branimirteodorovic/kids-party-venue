namespace KidsPartyVenue.Domain.Providers;

/// <summary>A photo on a provider's profile. Its files are stored under its ID, so it only keeps what the files don't say.</summary>
public sealed class ProviderMedia : Entity
{
    public const int MaxCount = 30;
    public const int MinCountForReview = 3;
    public const int CaptionMaxLength = 80;

    private ProviderMedia()
    {
    }

    public Guid Id { get; private set; }

    public Guid ProviderId { get; private set; }

    /// <summary>From 0, in the order the owner set.</summary>
    public int Position { get; private set; }

    /// <summary>Written by the owner in any language and shown as written.</summary>
    public string? Caption { get; private set; }

    /// <summary>In pixels, of the largest file.</summary>
    public int Width { get; private set; }

    /// <summary>In pixels, of the largest file.</summary>
    public int Height { get; private set; }

    /// <summary>Waits for the admin and isn't shown to parents.</summary>
    public bool IsPending { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }

    // Not a Result factory: only the aggregate creates photos, after Provider.AddMedia has checked them
    internal static ProviderMedia Create(
        Guid id, Guid providerId, int position, int width, int height, bool isPending, DateTime utcNow) =>
        new()
        {
            Id = id,
            ProviderId = providerId,
            Position = position,
            Width = width,
            Height = height,
            IsPending = isPending,
            CreatedAtUtc = utcNow
        };

    internal void Change(int position, string? caption)
    {
        Position = position;
        Caption = caption;
    }

    internal void Move(int position) => Position = position;

    internal void Approve() => IsPending = false;
}
