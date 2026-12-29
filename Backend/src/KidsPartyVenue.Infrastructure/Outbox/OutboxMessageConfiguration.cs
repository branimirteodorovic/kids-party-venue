using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Outbox;

internal sealed class OutboxMessageConfiguration : IEntityTypeConfiguration<OutboxMessage>
{
    public void Configure(EntityTypeBuilder<OutboxMessage> builder)
    {
        builder.ToTable("outbox_messages", table => table.HasCheckConstraint(
            "ck_outbox_messages_processed_or_failed",
            "processed_at_utc IS NULL OR failed_at_utc IS NULL"));
        builder.HasKey(m => m.Id);

        builder.Property(m => m.Type).HasMaxLength(OutboxMessage.TypeMaxLength);
        builder.Property(m => m.Content).HasColumnType("jsonb");
        builder.Property(m => m.Attempts).HasDefaultValue(0);
        builder.Property(m => m.LastError).HasMaxLength(OutboxMessage.LastErrorMaxLength);

        // The waiting messages, in the order the processor takes them
        builder.HasIndex(m => m.OccurredAtUtc).HasFilter("processed_at_utc IS NULL AND failed_at_utc IS NULL");
    }
}
