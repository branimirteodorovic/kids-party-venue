namespace KidsPartyVenue.Application.Notifications;

/// <summary>What a channel needs to send one notification. The ID stays the same when a send is retried.</summary>
public sealed record NotificationMessage(Guid NotificationId, string Address, string Subject, string Body, string? HtmlBody);
