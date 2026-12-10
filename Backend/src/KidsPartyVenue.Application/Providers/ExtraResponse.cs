namespace KidsPartyVenue.Application.Providers;

/// <summary>A paid add-on; the price is in whole dinars and the note ("2 kg") doesn't change it.</summary>
public sealed record ExtraResponse(Guid Id, string Name, string? Note, decimal Price);
