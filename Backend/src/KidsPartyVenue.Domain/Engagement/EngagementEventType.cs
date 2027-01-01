namespace KidsPartyVenue.Domain.Engagement;

/// <summary>Stored by name, so new events can be added anywhere.</summary>
public enum EngagementEventType
{
    /// <summary>The provider's card was seen in the search results.</summary>
    SearchImpression,

    /// <summary>The provider's page was opened.</summary>
    ProfileView
}
