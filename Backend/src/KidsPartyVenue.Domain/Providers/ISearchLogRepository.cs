namespace KidsPartyVenue.Domain.Providers;

public interface ISearchLogRepository
{
    /// <summary>
    /// Adds the entry, or replaces the one with the same search ID, which keeps its ID and time. An entry without results
    /// is never replaced. Saved at once, not with the unit of work, so parallel calls for one search don't fail.
    /// </summary>
    Task AddOrReplaceAsync(SearchLogEntry entry, CancellationToken cancellationToken);
}
