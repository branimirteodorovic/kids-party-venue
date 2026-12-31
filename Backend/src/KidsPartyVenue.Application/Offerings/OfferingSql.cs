using Dapper;
using KidsPartyVenue.Domain.Offerings;

namespace KidsPartyVenue.Application.Offerings;

/// <summary>
/// The provider's active offerings with their items, variants and options, as four statements for a multi-query that
/// has a <c>@ProviderId</c> parameter. The editor and the public page append them to their own SQL and read them with
/// <see cref="ReadAsync"/>.
/// </summary>
internal static class OfferingSql
{
    // xmin is cast through text, as for providers, because xid has no cast to bigint
    public const string Active = $"""
        SELECT
            id AS {nameof(OfferingRow.Id)},
            name AS {nameof(OfferingRow.Name)},
            pricing_model AS {nameof(OfferingRow.PricingModel)},
            price AS {nameof(OfferingRow.Price)},
            weekend_price AS {nameof(OfferingRow.WeekendPrice)},
            min_children AS {nameof(OfferingRow.MinChildren)},
            max_children AS {nameof(OfferingRow.MaxChildren)},
            duration_minutes AS {nameof(OfferingRow.DurationMinutes)},
            extra_child_included AS {nameof(OfferingRow.ExtraChildIncluded)},
            extra_child_price AS {nameof(OfferingRow.ExtraChildPrice)},
            group_discount_from AS {nameof(OfferingRow.GroupDiscountFrom)},
            group_discount_percent AS {nameof(OfferingRow.GroupDiscountPercent)},
            xmin::text::bigint AS {nameof(OfferingRow.Version)}
        FROM offerings
        WHERE provider_id = @ProviderId AND archived_at_utc IS NULL
        ORDER BY position;

        SELECT i.offering_id AS {nameof(ItemRow.OfferingId)}, i.text AS {nameof(ItemRow.Text)}
        FROM offering_included_items i
        JOIN offerings o ON o.id = i.offering_id
        WHERE o.provider_id = @ProviderId AND o.archived_at_utc IS NULL
        ORDER BY i.offering_id, i.position;

        SELECT v.offering_id AS {nameof(VariantRow.OfferingId)}, v.id AS {nameof(VariantRow.Id)},
               v.name AS {nameof(VariantRow.Name)}, v.surcharge AS {nameof(VariantRow.Surcharge)}
        FROM offering_variants v
        JOIN offerings o ON o.id = v.offering_id
        WHERE o.provider_id = @ProviderId AND o.archived_at_utc IS NULL
        ORDER BY v.offering_id, v.position;

        SELECT op.offering_id AS {nameof(OptionRow.OfferingId)}, op.id AS {nameof(OptionRow.Id)},
               op.name AS {nameof(OptionRow.Name)}
        FROM offering_options op
        JOIN offerings o ON o.id = op.offering_id
        WHERE o.provider_id = @ProviderId AND o.archived_at_utc IS NULL
        ORDER BY op.offering_id, op.position;
        """;

    /// <summary>
    /// What an offering costs in total for <c>@Children</c> children on a weekday, without variants and extras, against the
    /// alias <c>o</c> for <c>offerings</c>. Null when <c>@Children</c> is. The quote (5.2) must give the same total.
    /// </summary>
    public const string WeekdayTotal = """
        (CASE
            WHEN @Children IS NULL THEN NULL
            WHEN o.pricing_model = 'PerChild' THEN
                o.price * GREATEST(@Children, o.min_children)
                - CASE
                    WHEN @Children >= o.group_discount_from
                    THEN round(o.price * GREATEST(@Children, o.min_children) * o.group_discount_percent / 100, -1)
                    ELSE 0
                  END
            ELSE o.price + COALESCE(GREATEST(@Children - o.extra_child_included, 0) * o.extra_child_price, 0)
        END)
        """;

    /// <summary>The price per child that search filters by: the listed one, or a flat total divided by <c>@Children</c>.</summary>
    public const string PricePerChild =
        $"(CASE WHEN o.pricing_model = 'PerChild' THEN o.price ELSE {WeekdayTotal} / @Children END)";

    /// <summary>Reads the four result sets of <see cref="Active"/>, with the row versions only for the editor.</summary>
    public static async Task<List<OfferingResponse>> ReadAsync(SqlMapper.GridReader grid, bool withVersion)
    {
        List<OfferingRow> offerings = [.. await grid.ReadAsync<OfferingRow>()];
        ILookup<Guid, ItemRow> items = (await grid.ReadAsync<ItemRow>()).ToLookup(i => i.OfferingId);
        ILookup<Guid, VariantRow> variants = (await grid.ReadAsync<VariantRow>()).ToLookup(v => v.OfferingId);
        ILookup<Guid, OptionRow> options = (await grid.ReadAsync<OptionRow>()).ToLookup(o => o.OfferingId);

        return offerings
            .Select(o => new OfferingResponse
            {
                Id = o.Id,
                Name = o.Name,
                PricingModel = Enum.Parse<PricingModel>(o.PricingModel),
                Price = o.Price,
                WeekendPrice = o.WeekendPrice,
                MinChildren = o.MinChildren,
                MaxChildren = o.MaxChildren,
                DurationMinutes = o.DurationMinutes,
                IncludedItems = [.. items[o.Id].Select(i => i.Text)],
                ExtraChild = o.ExtraChildIncluded is int included
                    ? new ExtraChildResponse(included, o.ExtraChildPrice!.Value)
                    : null,
                GroupDiscount = o.GroupDiscountFrom is int from
                    ? new GroupDiscountResponse(from, o.GroupDiscountPercent!.Value)
                    : null,
                Variants = [.. variants[o.Id].Select(v => new OfferingVariantResponse(v.Id, v.Name, v.Surcharge))],
                Options = [.. options[o.Id].Select(op => new OfferingOptionResponse(op.Id, op.Name))],
                Version = withVersion ? (uint)o.Version : null
            })
            .ToList();
    }

    // The check constraints make each pair all-null or complete
    private sealed class OfferingRow
    {
        public Guid Id { get; init; }
        public string Name { get; init; } = string.Empty;
        public string PricingModel { get; init; } = string.Empty;
        public decimal Price { get; init; }
        public decimal? WeekendPrice { get; init; }
        public int MinChildren { get; init; }
        public int? MaxChildren { get; init; }
        public int DurationMinutes { get; init; }
        public int? ExtraChildIncluded { get; init; }
        public decimal? ExtraChildPrice { get; init; }
        public int? GroupDiscountFrom { get; init; }
        public int? GroupDiscountPercent { get; init; }
        public long Version { get; init; }
    }

    private sealed class ItemRow
    {
        public Guid OfferingId { get; init; }
        public string Text { get; init; } = string.Empty;
    }

    private sealed class VariantRow
    {
        public Guid OfferingId { get; init; }
        public Guid Id { get; init; }
        public string Name { get; init; } = string.Empty;
        public decimal Surcharge { get; init; }
    }

    private sealed class OptionRow
    {
        public Guid OfferingId { get; init; }
        public Guid Id { get; init; }
        public string Name { get; init; } = string.Empty;
    }
}
