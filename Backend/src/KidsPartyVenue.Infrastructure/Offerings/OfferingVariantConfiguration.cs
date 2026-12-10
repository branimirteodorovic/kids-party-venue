using KidsPartyVenue.Domain.Offerings;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Offerings;

internal sealed class OfferingVariantConfiguration : IEntityTypeConfiguration<OfferingVariant>
{
    public void Configure(EntityTypeBuilder<OfferingVariant> builder)
    {
        builder.ToTable("offering_variants");

        // Its own ID, kept across edits, because an inquiry line (5.3) names it
        builder.HasKey(v => v.Id);
        builder.Property(v => v.Id).ValueGeneratedNever();

        builder.Property(v => v.Name).HasMaxLength(OfferingVariant.NameMaxLength);
        builder.Property(v => v.Surcharge).HasPrecision(12, 2);
    }
}
