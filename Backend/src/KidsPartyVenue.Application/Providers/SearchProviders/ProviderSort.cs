namespace KidsPartyVenue.Application.Providers.SearchProviders;

public enum ProviderSort
{
    /// <summary>
    /// Chosen districts before nearby venues, then the highest score (relevance to the text, a complete profile, recent
    /// activity), then the newest profile.
    /// </summary>
    Recommended,

    /// <summary>The lowest estimated total first.</summary>
    Price
}
