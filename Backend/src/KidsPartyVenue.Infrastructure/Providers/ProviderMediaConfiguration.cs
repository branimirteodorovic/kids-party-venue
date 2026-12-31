using KidsPartyVenue.Domain.Providers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Providers;

internal sealed class ProviderMediaConfiguration : IEntityTypeConfiguration<ProviderMedia>
{
    public void Configure(EntityTypeBuilder<ProviderMedia> builder)
    {
        builder.ToTable("provider_media");

        // Its own ID, which the files are stored under. No unique index on the position: a reorder in one save would
        // break it row by row, so Provider keeps the order.
        builder.HasKey(m => m.Id);
        builder.Property(m => m.Id).ValueGeneratedNever();

        builder.Property(m => m.Caption).HasMaxLength(ProviderMedia.CaptionMaxLength);
    }
}
