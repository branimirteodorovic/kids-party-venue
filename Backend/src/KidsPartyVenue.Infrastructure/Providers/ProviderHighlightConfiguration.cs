using KidsPartyVenue.Domain.Providers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Providers;

internal sealed class ProviderHighlightConfiguration : IEntityTypeConfiguration<ProviderHighlight>
{
    public void Configure(EntityTypeBuilder<ProviderHighlight> builder)
    {
        builder.ToTable("provider_highlights");

        // The position is part of the key, so a replaced list updates its rows instead of deleting and inserting them
        builder.HasKey(h => new { h.ProviderId, h.Position });
        builder.Property(h => h.Position).ValueGeneratedNever();

        builder.Property(h => h.Icon).HasMaxLength(ProviderHighlight.IconMaxLength);
        builder.Property(h => h.Title).HasMaxLength(ProviderHighlight.TitleMaxLength);
        builder.Property(h => h.Note).HasMaxLength(ProviderHighlight.NoteMaxLength);
    }
}
