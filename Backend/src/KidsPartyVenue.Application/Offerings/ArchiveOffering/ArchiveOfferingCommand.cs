using KidsPartyVenue.Application.Messaging;

namespace KidsPartyVenue.Application.Offerings.ArchiveOffering;

/// <summary>Takes an offering off the profile; its row stays for the inquiries that point at it.</summary>
public sealed record ArchiveOfferingCommand(Guid ProviderId, Guid OfferingId, uint Version) : ICommand;
