using KidsPartyVenue.Domain.Offerings;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Offerings;

internal sealed class OfferingOptionConfiguration : IEntityTypeConfiguration<OfferingOption>
{
    public void Configure(EntityTypeBuilder<OfferingOption> builder)
    {
        builder.ToTable("offering_options");

        // Its own ID, kept across edits, because an inquiry line (5.3) names it. Names are unique per offering, which
        // Offering checks: a unique index would fail when two options swap names in one save.
        builder.HasKey(o => o.Id);
        builder.Property(o => o.Id).ValueGeneratedNever();

        builder.Property(o => o.Name).HasMaxLength(OfferingOption.NameMaxLength);
    }
}
