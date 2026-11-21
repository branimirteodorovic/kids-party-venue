using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Auditing;

internal sealed class AuditEntryConfiguration : IEntityTypeConfiguration<AuditEntry>
{
    public void Configure(EntityTypeBuilder<AuditEntry> builder)
    {
        builder.ToTable("audit_entries");
        builder.HasKey(e => e.Id);

        builder.Property(e => e.EntityType).HasMaxLength(AuditEntry.EntityTypeMaxLength);
        builder.Property(e => e.Action).HasConversion<string>().HasMaxLength(20);
        builder.Property(e => e.Changes).HasColumnType("jsonb");
        builder.Property(e => e.TraceId).HasMaxLength(AuditEntry.TraceIdMaxLength);

        // No foreign key to identity.users: the history outlives a deleted account

        // One profile's history (7.5) and one person's actions (P2.16)
        builder.HasIndex(e => new { e.EntityType, e.EntityId, e.OccurredAtUtc });
        builder.HasIndex(e => new { e.UserId, e.OccurredAtUtc });
    }
}
