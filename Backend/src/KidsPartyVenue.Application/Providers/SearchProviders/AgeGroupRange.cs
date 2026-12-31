using System.Diagnostics;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.Application.Providers.SearchProviders;

/// <summary>The whole years an age group covers, both ends included.</summary>
internal sealed record AgeGroupRange(int From, int To)
{
    public static AgeGroupRange Of(AgeGroup group) => group switch
    {
        AgeGroup.UpTo3 => new AgeGroupRange(0, 3),
        AgeGroup.From4To6 => new AgeGroupRange(4, 6),
        AgeGroup.From7To10 => new AgeGroupRange(7, 10),
        AgeGroup.From11 => new AgeGroupRange(11, VenueDetails.AgeLimit),
        _ => throw new UnreachableException()
    };
}
