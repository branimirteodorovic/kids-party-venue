using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Notifications;

/// <summary>What messages to users say about the site.</summary>
public interface ISiteInfo
{
    /// <summary>Where users can write with questions.</summary>
    string SupportAddress { get; }

    /// <summary>The page in the provider panel where owners edit their profile.</summary>
    string GetPanelProfileUrl(Language language);
}
