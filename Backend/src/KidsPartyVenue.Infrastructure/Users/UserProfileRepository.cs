using KidsPartyVenue.Domain.Users;
using KidsPartyVenue.Infrastructure.Database;
using Microsoft.EntityFrameworkCore;

namespace KidsPartyVenue.Infrastructure.Users;

internal sealed class UserProfileRepository(KidsPartyVenueDbContext context) : IUserProfileRepository
{
    public Task<UserProfile?> GetByIdAsync(Guid userId, CancellationToken cancellationToken) =>
        context.UserProfiles.SingleOrDefaultAsync(p => p.Id == userId, cancellationToken);

    public async Task<UserProfile?> GetByIdWithLockAsync(Guid userId, CancellationToken cancellationToken)
    {
        // FromSql sends the interpolated value as a parameter
        List<UserProfile> profiles = await context.UserProfiles
            .FromSql($"SELECT * FROM user_profiles WHERE id = {userId} FOR NO KEY UPDATE")
            .ToListAsync(cancellationToken);

        return profiles.SingleOrDefault();
    }

    public void Insert(UserProfile profile) => context.UserProfiles.Add(profile);
}
