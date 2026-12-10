namespace KidsPartyVenue.Domain.Offerings;

public interface IOfferingRepository
{
    /// <summary>An offering with its included items, variants and options, archived or not.</summary>
    Task<Offering?> GetByIdAsync(Guid offeringId, CancellationToken cancellationToken);

    /// <summary>The provider's offerings that aren't archived, in their order.</summary>
    Task<IReadOnlyList<Offering>> GetActiveByProviderAsync(Guid providerId, CancellationToken cancellationToken);

    /// <summary>Whether the provider has an offering that isn't archived, which a venue needs before review.</summary>
    Task<bool> HasActiveAsync(Guid providerId, CancellationToken cancellationToken);

    /// <summary>The row version of a loaded offering, which the editor sends back, as for providers.</summary>
    uint GetVersion(Offering offering);

    void Insert(Offering offering);
}
