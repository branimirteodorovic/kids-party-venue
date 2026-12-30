using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Outbox;

internal sealed class HandledOutboxMessageConfiguration : IEntityTypeConfiguration<HandledOutboxMessage>
{
    public void Configure(EntityTypeBuilder<HandledOutboxMessage> builder)
    {
        builder.ToTable("handled_outbox_messages");
        builder.HasKey(h => new { h.OutboxMessageId, h.Handler });

        builder.Property(h => h.Handler).HasMaxLength(HandledOutboxMessage.HandlerMaxLength);

        // The cleanup deletes messages in bulk and relies on the database to delete these with them
        builder.HasOne<OutboxMessage>()
            .WithMany()
            .HasForeignKey(h => h.OutboxMessageId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
