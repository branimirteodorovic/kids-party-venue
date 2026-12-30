using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Invitations;

// Not audited: the row says who invited whom and when, and the audit log would keep the address for good
internal sealed class ProviderInvitationConfiguration : IEntityTypeConfiguration<ProviderInvitation>
{
    public void Configure(EntityTypeBuilder<ProviderInvitation> builder)
    {
        builder.ToTable("provider_invitations");
        builder.HasKey(i => i.Id);
        builder.Property(i => i.Id).ValueGeneratedNever();

        builder.Property(i => i.TokenHash).HasMaxLength(64);
        builder.HasIndex(i => i.TokenHash).IsUnique();

        builder.Property(i => i.Email).HasMaxLength(ProviderInvitation.EmailMaxLength);
        builder.Property(i => i.Language)
            .HasConversion(language => language.ToCode(), code => LanguageCodes.FromCode(code))
            .HasMaxLength(2);

        // One profile's history
        builder.HasIndex(i => new { i.ProviderId, i.CreatedAtUtc });

        // At most one current invitation, even if a command forgets the lock
        builder.HasIndex(i => i.ProviderId).IsUnique().HasFilter("revoked_at_utc IS NULL");

        builder.HasOne<Provider>()
            .WithMany()
            .HasForeignKey(i => i.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
