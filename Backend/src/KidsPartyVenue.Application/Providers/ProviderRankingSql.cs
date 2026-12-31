namespace KidsPartyVenue.Application.Providers;

/// <summary>
/// The score behind the recommended order of a search: up to 60 points for relevance, 20 for a complete profile and 10
/// for recent activity.
/// </summary>
internal static class ProviderRankingSql
{
    // Compared with the best match of the whole search. The best rank is 0 when the text only excludes words
    private const string Relevance = "60 * coalesce(p.text_rank / nullif(max(p.text_rank) OVER (), 0), 0)";

    // Only what a profile can be published without, and only what parents already see
    private const string Completeness = """
        20 / 6.0 * (
            (p.description IS NOT NULL)::int
            + ((SELECT count(*) FROM provider_media pm WHERE pm.provider_id = p.id AND NOT pm.is_pending) >= 6)::int
            + ((SELECT count(*) FROM provider_amenities pa WHERE pa.provider_id = p.id) >= 3)::int
            + (EXISTS (SELECT 1 FROM provider_highlights ph WHERE ph.provider_id = p.id))::int
            + (p.transit_note IS NOT NULL OR p.parking_note IS NOT NULL)::int
            + (num_nulls(
                p.venue_own_cake, p.venue_own_food_and_drinks, p.venue_party, p.venue_card_payment, p.venue_own_animator) = 0)::int)
        """;

    // In steps, so saving a profile every day doesn't keep it on top
    private const string Activity = """
        CASE
            WHEN p.claimed_at_utc IS NULL THEN 0
            WHEN p.last_change_at_utc >= @UtcNow - interval '90 days' THEN 10
            WHEN p.last_change_at_utc >= @UtcNow - interval '180 days' THEN 5
            ELSE 0
        END
        """;

    /// <summary>The later of the last changes to the profile and to its active offerings, against <c>p</c> for <c>providers</c>.</summary>
    public const string LastChange = """
        greatest(
            p.updated_at_utc,
            (SELECT max(o.updated_at_utc) FROM offerings o WHERE o.provider_id = p.id AND o.archived_at_utc IS NULL))
        """;

    /// <summary>
    /// Against <c>p</c> for the matches: <c>providers</c> rows with their <c>text_rank</c> (null without a text) and
    /// <c>last_change_at_utc</c>. It compares all of them in a window, so it can't be used inside another window function.
    /// </summary>
    public const string Score = $"({Relevance} + {Completeness} + {Activity})";
}
