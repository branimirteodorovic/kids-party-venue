namespace KidsPartyVenue.Domain.Offerings;

/// <summary>An option as sent: with the ID of an existing one, or none for a new one.</summary>
public sealed record OptionText(Guid? Id, string Name);
