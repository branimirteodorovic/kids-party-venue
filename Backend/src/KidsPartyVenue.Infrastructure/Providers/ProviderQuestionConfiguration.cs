using KidsPartyVenue.Domain.Providers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Providers;

internal sealed class ProviderQuestionConfiguration : IEntityTypeConfiguration<ProviderQuestion>
{
    public void Configure(EntityTypeBuilder<ProviderQuestion> builder)
    {
        builder.ToTable("provider_questions");

        // The position is part of the key, so a replaced list updates its rows instead of deleting and inserting them
        builder.HasKey(q => new { q.ProviderId, q.Position });
        builder.Property(q => q.Position).ValueGeneratedNever();

        builder.Property(q => q.Question).HasMaxLength(ProviderQuestion.QuestionMaxLength);
        builder.Property(q => q.Answer).HasMaxLength(ProviderQuestion.AnswerMaxLength);
    }
}
