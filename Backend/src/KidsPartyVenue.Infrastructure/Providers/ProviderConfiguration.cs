using KidsPartyVenue.Application.Providers;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Cities;
using KidsPartyVenue.Domain.Phones;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Slugs;
using KidsPartyVenue.Domain.Venues;
using KidsPartyVenue.Infrastructure.Auditing;
using KidsPartyVenue.Infrastructure.Geography;
using KidsPartyVenue.Infrastructure.Phones;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NpgsqlTypes;

namespace KidsPartyVenue.Infrastructure.Providers;

internal sealed class ProviderConfiguration : IEntityTypeConfiguration<Provider>
{
    /// <summary>A shadow property mapped to Postgres <c>xmin</c>, so Domain doesn't carry a persistence detail.</summary>
    internal const string VersionProperty = "Version";

    /// <summary>A shadow property too: only search reads it (3.6), and the audit log skips shadow properties.</summary>
    private const string SearchVectorProperty = "SearchVector";

    public void Configure(EntityTypeBuilder<Provider> builder)
    {
        builder.ToTable("providers", table =>
        {
            table.HasCheckConstraint(
                "ck_providers_booking_policy_complete",
                """
                (booking_deposit_type IS NULL AND booking_deposit_value IS NULL
                    AND booking_deposit_due_days IS NULL AND booking_final_child_count_days IS NULL)
                OR (booking_deposit_type IS NOT NULL AND booking_final_child_count_days IS NOT NULL)
                """);
            table.HasCheckConstraint(
                "ck_providers_booking_deposit",
                """
                booking_deposit_type IS NULL
                OR (booking_deposit_type = 'None' AND booking_deposit_value IS NULL AND booking_deposit_due_days IS NULL)
                OR (booking_deposit_type IN ('Percentage', 'FixedAmount')
                    AND booking_deposit_value IS NOT NULL AND booking_deposit_due_days IS NOT NULL)
                """);
            table.HasCheckConstraint(
                "ck_providers_venue_details_complete",
                """
                (venue_max_children IS NULL AND venue_max_adults IS NULL AND venue_min_age IS NULL AND venue_max_age IS NULL)
                OR (venue_max_children IS NOT NULL AND venue_min_age IS NOT NULL AND venue_max_age IS NOT NULL)
                """);
            table.HasCheckConstraint("ck_providers_venue_age_range", "venue_min_age <= venue_max_age");
            table.HasCheckConstraint(
                "ck_providers_venue_details_category",
                "category = 'Venue' OR venue_max_children IS NULL");
            table.HasCheckConstraint(
                "ck_providers_venue_cake_fee",
                "(venue_own_cake_fee IS NOT NULL) = (venue_own_cake IS NOT DISTINCT FROM 'WithFee')");
            table.HasCheckConstraint(
                "ck_providers_venue_food_fee",
                "venue_own_food_and_drinks_fee IS NULL OR venue_own_food_and_drinks = 'WithFee'");
            table.HasCheckConstraint(
                "ck_providers_venue_answers_category",
                """
                category = 'Venue'
                OR (venue_own_cake IS NULL AND venue_own_food_and_drinks IS NULL AND venue_party IS NULL
                    AND venue_allergies IS NULL AND venue_card_payment IS NULL AND venue_extra_children IS NULL
                    AND venue_own_animator IS NULL)
                """);
            table.HasCheckConstraint(
                "ck_providers_hidden",
                "(hidden_at_utc IS NULL) = (hidden_reason IS NULL)");
            table.HasCheckConstraint(
                "ck_providers_blocked",
                "NOT is_blocked OR hidden_at_utc IS NOT NULL");
            // A submit time without a pending text is fine: only photos may be waiting, and those are other rows (3.3)
            table.HasCheckConstraint(
                "ck_providers_pending_changes",
                """
                (changes_submitted_at_utc IS NOT NULL OR (pending_name IS NULL AND NOT pending_description_set))
                AND (pending_description IS NULL OR pending_description_set)
                AND (changes_returned_at_utc IS NULL OR changes_submitted_at_utc IS NOT NULL)
                AND (changes_returned_at_utc IS NULL) = (changes_return_comment IS NULL)
                """);
        });
        builder.HasKey(p => p.Id);

        // Every change is recorded with its owned values, amenities and members (1.14a); the edit timestamp is noise there
        builder.IsAudited();
        builder.Property(p => p.UpdatedAtUtc).IsNotAudited();
        builder.Property(p => p.Id).ValueGeneratedNever();

        builder.Property(p => p.Slug).HasMaxLength(UrlSlug.MaxLength);
        builder.HasIndex(p => p.Slug).IsUnique();

        builder.Property(p => p.Name).HasMaxLength(Provider.NameMaxLength);
        builder.Property(p => p.Category).HasConversion<string>().HasMaxLength(20);
        builder.Property(p => p.Description).HasMaxLength(Provider.DescriptionMaxLength);
        builder.Property(p => p.Address).HasMaxLength(Provider.AddressMaxLength);

        builder.Property(p => p.Location)
            .HasConversion(new GeoCoordinateConverter())
            .HasColumnType(GeoCoordinateConverter.ColumnType);
        builder.HasIndex(p => p.Location).HasMethod("gist");

        builder.Property(p => p.AreaLabel).HasMaxLength(Provider.AreaLabelMaxLength);
        builder.Property(p => p.TransitNote).HasMaxLength(Provider.NoteMaxLength);
        builder.Property(p => p.ParkingNote).HasMaxLength(Provider.NoteMaxLength);
        builder.Property(p => p.TourUrl).HasMaxLength(Provider.TourUrlMaxLength);

        // Kept up to date by Postgres; the texts waiting for the admin are other columns, so they can't be found
        builder.Property<NpgsqlTsVector>(SearchVectorProperty)
            .HasComputedColumnSql(ProviderTextSql.Vector, stored: true);
        builder.HasIndex(SearchVectorProperty).HasMethod("gin");

        builder.Property(p => p.Phone)
            .HasConversion<PhoneNumberConverter>()
            .HasMaxLength(PhoneNumber.MaxLength);

        // Owned, so the policy's columns live in this table and it is null until set
        builder.OwnsOne(p => p.BookingPolicy, policy =>
        {
            policy.Property(b => b.DepositType)
                .HasColumnName("booking_deposit_type")
                .HasConversion<string>()
                .HasMaxLength(20);
            policy.Property(b => b.DepositValue).HasColumnName("booking_deposit_value").HasPrecision(12, 2);
            policy.Property(b => b.DepositDueDays).HasColumnName("booking_deposit_due_days");
            policy.Property(b => b.FinalChildCountDays).HasColumnName("booking_final_child_count_days");
        });

        // Owned like the booking policy; the complete check makes venue_max_children stand for the whole set
        builder.OwnsOne(p => p.VenueDetails, venue =>
        {
            venue.Property(v => v.MaxChildren).HasColumnName("venue_max_children");
            venue.Property(v => v.MaxAdults).HasColumnName("venue_max_adults");
            venue.Property(v => v.MinAge).HasColumnName("venue_min_age");
            venue.Property(v => v.MaxAge).HasColumnName("venue_max_age");
        });

        // Every answer is optional, so a row with none reads back as null, which ChangeVenueAnswers stores anyway
        builder.OwnsOne(p => p.VenueAnswers, answers =>
        {
            answers.Property(a => a.OwnCake).HasColumnName("venue_own_cake").HasConversion<string>().HasMaxLength(20);
            answers.Property(a => a.OwnCakeFee).HasColumnName("venue_own_cake_fee");
            answers.Property(a => a.OwnFoodAndDrinks)
                .HasColumnName("venue_own_food_and_drinks")
                .HasConversion<string>()
                .HasMaxLength(20);
            answers.Property(a => a.OwnFoodAndDrinksFee).HasColumnName("venue_own_food_and_drinks_fee");
            answers.Property(a => a.Party).HasColumnName("venue_party").HasConversion<string>().HasMaxLength(20);
            answers.Property(a => a.Allergies).HasColumnName("venue_allergies").HasMaxLength(VenueAnswers.TextMaxLength);
            answers.Property(a => a.CardPayment).HasColumnName("venue_card_payment");
            answers.Property(a => a.ExtraChildren)
                .HasColumnName("venue_extra_children")
                .HasMaxLength(VenueAnswers.TextMaxLength);
            answers.Property(a => a.OwnAnimator).HasColumnName("venue_own_animator").HasConversion<string>().HasMaxLength(20);
            answers.Ignore(a => a.IsEmpty);
        });

        builder.Property(p => p.Status).HasConversion<string>().HasMaxLength(20);
        builder.Property(p => p.ReviewNotes).HasMaxLength(Provider.ReviewNotesMaxLength);
        builder.Property(p => p.HiddenReason).HasMaxLength(Provider.HiddenReasonMaxLength);
        builder.Property(p => p.IsBlocked).HasDefaultValue(false);

        // The owner's texts waiting for the admin (1.14c); the public page reads only the live name and description
        builder.Property(p => p.PendingName).HasMaxLength(Provider.NameMaxLength);
        builder.Property(p => p.PendingDescription).HasMaxLength(Provider.DescriptionMaxLength);
        builder.Property(p => p.PendingDescriptionSet).HasDefaultValue(false);
        builder.Property(p => p.ChangesReturnComment).HasMaxLength(Provider.ReturnCommentMaxLength);
        builder.Ignore(p => p.HasPendingChanges);

        // Optimistic concurrency for profile edits (1.9)
        builder.Property<uint>(VersionProperty).IsRowVersion();

        builder.Ignore(p => p.IsClaimed);

        // Part of the aggregate, so they always load with it and ChangeAmenities diffs against the real set
        builder.HasMany(p => p.Amenities)
            .WithOne()
            .HasForeignKey(a => a.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(p => p.Amenities).AutoInclude();

        // Part of the aggregate too, so last-owner protection always checks the real set
        builder.HasMany(p => p.Members)
            .WithOne()
            .HasForeignKey(m => m.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(p => p.Members).AutoInclude();

        // Part of the aggregate, so ChangeVenueAnswers updates the rows at each position in place
        builder.HasMany(p => p.Questions)
            .WithOne()
            .HasForeignKey(q => q.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(p => p.Questions).AutoInclude();

        // Part of the aggregate, so ChangeHighlights updates the rows at each position in place
        builder.HasMany(p => p.Highlights)
            .WithOne()
            .HasForeignKey(h => h.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(p => p.Highlights).AutoInclude();

        // Part of the aggregate, so ChangeExtras diffs against the real list by ID
        builder.HasMany(p => p.Extras)
            .WithOne()
            .HasForeignKey(e => e.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(p => p.Extras).AutoInclude();

        // Part of the aggregate, so the limit, the order and the pending set are checked against the real photos
        builder.HasMany(p => p.Media)
            .WithOne()
            .HasForeignKey(m => m.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(p => p.Media).AutoInclude();

        builder.HasOne<City>()
            .WithMany()
            .HasForeignKey(p => p.CityId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<District>()
            .WithMany()
            .HasForeignKey(p => p.DistrictId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
