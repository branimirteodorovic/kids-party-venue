using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Offerings;

namespace KidsPartyVenue.Application.Offerings.CreateOffering;

/// <summary>Adds an offering after the provider's active ones.</summary>
public sealed record CreateOfferingCommand(Guid ProviderId, OfferingTerms Terms) : ICommand<OfferingVersionResponse>;
