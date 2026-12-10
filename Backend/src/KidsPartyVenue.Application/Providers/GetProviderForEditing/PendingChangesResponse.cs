namespace KidsPartyVenue.Application.Providers.GetProviderForEditing;

/// <summary>
/// The owner's new name and description for a published profile, waiting for the admin; the live ones are on the
/// editor response itself.
/// </summary>
/// <param name="Name">The new name; null when the name isn't changing.</param>
/// <param name="DescriptionChanged">True when the description is changing, also when it is being removed.</param>
/// <param name="Description">The new description; null when unchanged or removed.</param>
/// <param name="SubmittedAtUtc">When the owner last changed them.</param>
/// <param name="ReturnedAtUtc">When the admin returned them to the owner; null while they wait for the admin.</param>
/// <param name="ReturnComment">What the admin asked to fix; set exactly while they are returned.</param>
public sealed record PendingChangesResponse(
    string? Name,
    bool DescriptionChanged,
    string? Description,
    DateTime SubmittedAtUtc,
    DateTime? ReturnedAtUtc,
    string? ReturnComment);
