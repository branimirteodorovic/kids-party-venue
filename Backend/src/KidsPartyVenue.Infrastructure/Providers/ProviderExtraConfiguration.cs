using KidsPartyVenue.Domain.Providers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Providers;

internal sealed class ProviderExtraConfiguration : IEntityTypeConfiguration<ProviderExtra>
{
    public void Configure(EntityTypeBuilder<ProviderExtra> builder)
    {
        builder.ToTable("provider_extras");

        // Its own ID, kept across edits, because an inquiry line (5.3) names it. No unique index on the position or the
        // name: a reorder or a swap in one save would break it row by row, so Provider checks the names.
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).ValueGeneratedNever();

        builder.Property(e => e.Name).HasMaxLength(ProviderExtra.NameMaxLength);
        builder.Property(e => e.Note).HasMaxLength(ProviderExtra.NoteMaxLength);
        builder.Property(e => e.Price).HasPrecision(12, 2);
    }
}
