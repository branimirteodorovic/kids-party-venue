namespace KidsPartyVenue.Application.Notifications;

/// <summary>One email in both of its versions.</summary>
internal sealed record EmailContent(string Body, string HtmlBody);
