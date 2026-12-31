using AwesomeAssertions;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.UnitTests.Providers;

internal static class ProviderPhotos
{
    /// <summary>Adds approved photos; by default as many as a review needs.</summary>
    public static void AddPhotos(this Provider provider, DateTime utcNow, int count = ProviderMedia.MinCountForReview)
    {
        for (int i = 0; i < count; i++)
        {
            provider.AddMedia(Guid.CreateVersion7(), 1600, 1200, requiresReview: false, utcNow).IsSuccess.Should().BeTrue();
        }
    }
}
