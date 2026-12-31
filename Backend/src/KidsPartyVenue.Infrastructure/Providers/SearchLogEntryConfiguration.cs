using KidsPartyVenue.Domain.Cities;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Providers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Providers;

internal sealed class SearchLogEntryConfiguration : IEntityTypeConfiguration<SearchLogEntry>
{
    public void Configure(EntityTypeBuilder<SearchLogEntry> builder)
    {
        builder.ToTable("search_log_entries", table => table.HasCheckConstraint(
            "ck_search_log_entries_result_count",
            "result_count >= 0"));
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).ValueGeneratedNever();

        builder.Property(e => e.Category).HasConversion<string>().HasMaxLength(20);
        builder.PrimitiveCollection(e => e.Ages).ElementType(age => age.HasConversion<string>());
        builder.Property(e => e.PricePerChildFrom).HasPrecision(12, 2);
        builder.Property(e => e.PricePerChildTo).HasPrecision(12, 2);
        builder.Property(e => e.Budget).HasPrecision(12, 2);
        builder.Property(e => e.Language)
            .HasConversion(language => language.ToCode(), code => LanguageCodes.FromCode(code))
            .HasMaxLength(2);

        builder.HasOne<City>()
            .WithMany()
            .HasForeignKey(e => e.CityId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(e => e.SearchId).IsUnique();
        builder.HasIndex(e => e.SearchedAtUtc);
    }
}
