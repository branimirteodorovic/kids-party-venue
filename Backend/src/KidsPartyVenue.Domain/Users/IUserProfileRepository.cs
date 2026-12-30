namespace KidsPartyVenue.Domain.Users;

public interface IUserProfileRepository
{
    Task<UserProfile?> GetByIdAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>
    /// Also locks the profile until the caller's transaction ends, so other requests that lock it wait for each other.
    /// </summary>
    Task<UserProfile?> GetByIdWithLockAsync(Guid userId, CancellationToken cancellationToken);

    void Insert(UserProfile profile);
}
