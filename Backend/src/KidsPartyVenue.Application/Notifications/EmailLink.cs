namespace KidsPartyVenue.Application.Notifications;

/// <summary>What an email asks its reader to open, shown as a button in the HTML version.</summary>
internal sealed record EmailLink(string Label, string Url);
