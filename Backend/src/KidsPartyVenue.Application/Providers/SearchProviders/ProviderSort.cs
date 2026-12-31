namespace KidsPartyVenue.Application.Providers.SearchProviders;

public enum ProviderSort
{
    /// <summary>
    /// Chosen districts before nearby venues, then the best match for the text, then the newest profile, until ranking (3.7).
    /// </summary>
    Recommended,

    /// <summary>The lowest estimated total first.</summary>
    Price
}
