using KidsPartyVenue.Domain.Offerings;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Offerings;

internal sealed class OfferingIncludedItemConfiguration : IEntityTypeConfiguration<OfferingIncludedItem>
{
    public void Configure(EntityTypeBuilder<OfferingIncludedItem> builder)
    {
        builder.ToTable("offering_included_items");

        // The position is part of the key, so a replaced list updates its rows instead of deleting and inserting them
        builder.HasKey(i => new { i.OfferingId, i.Position });
        builder.Property(i => i.Position).ValueGeneratedNever();

        builder.Property(i => i.Text).HasMaxLength(OfferingIncludedItem.TextMaxLength);
    }
}
