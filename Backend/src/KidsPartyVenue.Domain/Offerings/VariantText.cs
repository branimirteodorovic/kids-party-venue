namespace KidsPartyVenue.Domain.Offerings;

/// <summary>A variant as sent: with the ID of an existing one, or none for a new one.</summary>
public sealed record VariantText(Guid? Id, string Name, decimal Surcharge);
