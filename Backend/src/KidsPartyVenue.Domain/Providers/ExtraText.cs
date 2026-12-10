namespace KidsPartyVenue.Domain.Providers;

/// <summary>An extra as sent: with the ID of an existing one, or none for a new one; <see cref="Provider.ChangeExtras"/> checks it.</summary>
public sealed record ExtraText(Guid? Id, string Name, string? Note, decimal Price);
