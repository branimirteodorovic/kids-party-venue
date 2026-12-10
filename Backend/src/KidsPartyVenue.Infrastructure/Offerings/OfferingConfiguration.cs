using KidsPartyVenue.Domain.Offerings;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Infrastructure.Auditing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Offerings;

internal sealed class OfferingConfiguration : IEntityTypeConfiguration<Offering>
{
    /// <summary>A shadow property mapped to Postgres <c>xmin</c>, as for providers.</summary>
    internal const string VersionProperty = "Version";

    public void Configure(EntityTypeBuilder<Offering> builder)
    {
        builder.ToTable("offerings", table =>
        {
            table.HasCheckConstraint(
                "ck_offerings_extra_child",
                "(extra_child_included IS NULL) = (extra_child_price IS NULL)");
            table.HasCheckConstraint(
                "ck_offerings_extra_child_flat",
                "extra_child_included IS NULL OR pricing_model = 'Flat'");
            table.HasCheckConstraint(
                "ck_offerings_group_discount",
                "(group_discount_from IS NULL) = (group_discount_percent IS NULL)");
            table.HasCheckConstraint(
                "ck_offerings_group_discount_per_child",
                "group_discount_from IS NULL OR pricing_model = 'PerChild'");
            table.HasCheckConstraint(
                "ck_offerings_children",
                "min_children >= 1 AND (max_children IS NULL OR max_children >= min_children)");
        });
        builder.HasKey(o => o.Id);

        // Every change is recorded with its items, variants and options (1.14a); the edit timestamp is noise there
        builder.IsAudited();
        builder.Property(o => o.UpdatedAtUtc).IsNotAudited();
        builder.Property(o => o.Id).ValueGeneratedNever();

        builder.Property(o => o.Name).HasMaxLength(Offering.NameMaxLength);
        builder.Property(o => o.PricingModel).HasConversion<string>().HasMaxLength(20);
        builder.Property(o => o.Price).HasPrecision(12, 2);
        builder.Property(o => o.WeekendPrice).HasPrecision(12, 2);

        // Owned, so the pairs live in this table and each is null until set
        builder.OwnsOne(o => o.ExtraChild, extra =>
        {
            extra.Property(e => e.IncludedChildren).HasColumnName("extra_child_included");
            extra.Property(e => e.PricePerChild).HasColumnName("extra_child_price").HasPrecision(12, 2);
        });

        builder.OwnsOne(o => o.GroupDiscount, discount =>
        {
            discount.Property(d => d.FromChildren).HasColumnName("group_discount_from");
            discount.Property(d => d.Percent).HasColumnName("group_discount_percent");
        });

        builder.Ignore(o => o.IsArchived);

        // Optimistic concurrency for offering edits
        builder.Property<uint>(VersionProperty).IsRowVersion();

        // The public page and the editor list a provider's active offerings in order
        builder.HasIndex(o => new { o.ProviderId, o.Position }).HasFilter("archived_at_utc IS NULL");

        builder.HasOne<Provider>()
            .WithMany()
            .HasForeignKey(o => o.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);

        // Part of the aggregate, so Change diffs against the real lists
        builder.HasMany(o => o.IncludedItems)
            .WithOne()
            .HasForeignKey(i => i.OfferingId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(o => o.IncludedItems).AutoInclude();

        builder.HasMany(o => o.Variants)
            .WithOne()
            .HasForeignKey(v => v.OfferingId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(o => o.Variants).AutoInclude();

        builder.HasMany(o => o.Options)
            .WithOne()
            .HasForeignKey(o => o.OfferingId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(o => o.Options).AutoInclude();
    }
}
