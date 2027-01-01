using KidsPartyVenue.Domain.Engagement;
using KidsPartyVenue.Domain.Providers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Engagement;

internal sealed class EngagementEventConfiguration : IEntityTypeConfiguration<EngagementEvent>
{
    public void Configure(EntityTypeBuilder<EngagementEvent> builder)
    {
        // A check passes when it is null, so the missing position has to be tested for
        builder.ToTable("engagement_events", table => table.HasCheckConstraint(
            "ck_engagement_events_position",
            "(type = 'SearchImpression') = (position IS NOT NULL) AND (position IS NULL OR position >= 1)"));
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).ValueGeneratedNever();

        builder.Property(e => e.Type).HasConversion<string>().HasMaxLength(30);

        builder.HasOne<Provider>()
            .WithMany()
            .HasForeignKey(e => e.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(e => new { e.ProviderId, e.Type, e.OccurredAtUtc });
        builder.HasIndex(e => e.OccurredAtUtc);
    }
}
