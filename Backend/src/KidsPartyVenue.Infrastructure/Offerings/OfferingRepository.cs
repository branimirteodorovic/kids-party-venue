using KidsPartyVenue.Domain.Offerings;
using KidsPartyVenue.Infrastructure.Database;
using Microsoft.EntityFrameworkCore;

namespace KidsPartyVenue.Infrastructure.Offerings;

internal sealed class OfferingRepository(KidsPartyVenueDbContext context) : IOfferingRepository
{
    public Task<Offering?> GetByIdAsync(Guid offeringId, CancellationToken cancellationToken) =>
        context.Offerings.SingleOrDefaultAsync(o => o.Id == offeringId, cancellationToken);

    public async Task<IReadOnlyList<Offering>> GetActiveByProviderAsync(Guid providerId, CancellationToken cancellationToken) =>
        await context.Offerings
            .Where(o => o.ProviderId == providerId && o.ArchivedAtUtc == null)
            .OrderBy(o => o.Position)
            .ToListAsync(cancellationToken);

    public Task<bool> HasActiveAsync(Guid providerId, CancellationToken cancellationToken) =>
        context.Offerings.AnyAsync(o => o.ProviderId == providerId && o.ArchivedAtUtc == null, cancellationToken);

    public uint GetVersion(Offering offering) =>
        context.Entry(offering).Property<uint>(OfferingConfiguration.VersionProperty).CurrentValue;

    public void Insert(Offering offering) => context.Offerings.Add(offering);
}
