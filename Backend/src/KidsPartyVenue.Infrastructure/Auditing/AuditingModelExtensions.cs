using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KidsPartyVenue.Infrastructure.Auditing;

/// <summary>Opt-in markers for <see cref="AuditInterceptor"/>, kept in the EF model so Domain stays unaware of them.</summary>
internal static class AuditingModelExtensions
{
    private const string AuditedAnnotation = "Auditing:Audited";
    private const string IgnoredAnnotation = "Auditing:Ignored";

    /// <summary>
    /// Audits this aggregate root. Its owned types and the collections it owns (a foreign key back to it with a
    /// navigation from it) are recorded in the root's entry.
    /// </summary>
    public static EntityTypeBuilder<T> IsAudited<T>(this EntityTypeBuilder<T> builder)
        where T : class =>
        builder.HasAnnotation(AuditedAnnotation, true);

    /// <summary>Leaves a property out of the audit, for bookkeeping that changes on every save.</summary>
    public static PropertyBuilder<T> IsNotAudited<T>(this PropertyBuilder<T> builder) =>
        builder.HasAnnotation(IgnoredAnnotation, true);

    public static bool IsAudited(this IReadOnlyEntityType entityType) =>
        entityType.FindAnnotation(AuditedAnnotation)?.Value is true;

    public static bool IsNotAudited(this IReadOnlyProperty property) =>
        property.FindAnnotation(IgnoredAnnotation)?.Value is true;
}
