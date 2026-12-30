using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Notifications;

internal sealed class NotificationConfiguration : IEntityTypeConfiguration<Notification>
{
    public void Configure(EntityTypeBuilder<Notification> builder)
    {
        builder.ToTable("notifications", table =>
        {
            table.HasCheckConstraint(
                "ck_notifications_body_until_sent",
                "(body IS NULL) = (sent_at_utc IS NOT NULL)");
            table.HasCheckConstraint(
                "ck_notifications_html_body_until_sent",
                "html_body IS NULL OR sent_at_utc IS NULL");
        });
        builder.HasKey(n => n.Id);
        builder.Property(n => n.Id).ValueGeneratedNever();

        builder.Property(n => n.Type).HasConversion<string>().HasMaxLength(50);
        builder.Property(n => n.Channel).HasConversion<string>().HasMaxLength(20);
        builder.Property(n => n.Address).HasMaxLength(Notification.AddressMaxLength);
        builder.Property(n => n.Language)
            .HasConversion(language => language.ToCode(), code => LanguageCodes.FromCode(code))
            .HasMaxLength(2);
        builder.Property(n => n.Subject).HasMaxLength(Notification.SubjectMaxLength);

        // The address is personal data, so it goes with the account
        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(n => n.RecipientUserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
