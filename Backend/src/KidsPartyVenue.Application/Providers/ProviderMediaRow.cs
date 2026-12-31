using KidsPartyVenue.Application.Abstractions.Storage;

namespace KidsPartyVenue.Application.Providers;

/// <summary>A photo as read from the database, before its URLs are added.</summary>
internal sealed class ProviderMediaRow
{
    /// <summary>The columns of this row, for a query on <c>provider_media</c>.</summary>
    public const string Columns = $"""
        id AS {nameof(Id)}, caption AS {nameof(Caption)}, width AS {nameof(Width)}, height AS {nameof(Height)},
        is_pending AS {nameof(IsPending)}
        """;

    /// <summary>Set only by queries that read photos of several providers.</summary>
    public Guid ProviderId { get; init; }
    public Guid Id { get; init; }
    public string? Caption { get; init; }
    public int Width { get; init; }
    public int Height { get; init; }
    public bool IsPending { get; init; }

    public MediaResponse ToResponse(Guid providerId, IFileStorage storage) =>
        new(
            Id,
            Caption,
            Width,
            Height,
            storage.GetUrl(providerId, Id, 400),
            storage.GetUrl(providerId, Id, 800),
            storage.GetUrl(providerId, Id, 1600));

    public EditorMediaResponse ToEditorResponse(Guid providerId, IFileStorage storage) =>
        new(
            Id,
            Caption,
            Width,
            Height,
            storage.GetUrl(providerId, Id, 400),
            storage.GetUrl(providerId, Id, 800),
            storage.GetUrl(providerId, Id, 1600),
            IsPending);
}
