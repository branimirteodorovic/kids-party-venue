namespace KidsPartyVenue.Application.Providers;

/// <summary>
/// The SQL of full-text search over providers. The EF configuration builds the generated <c>search_vector</c> column from
/// it, so a change here needs a migration.
/// </summary>
public static class ProviderTextSql
{
    // Takes up one position, so a phrase can't match the end of one text and the start of the next. No search contains it
    private const string Gap = "'_:1'::tsvector";

    /// <summary>The live name, area label and description of a <c>providers</c> row, the name weighing most.</summary>
    public static readonly string Vector =
        $"{Weighted("name", 'A')} || {Gap} || {Weighted("coalesce(area_label, '')", 'B')} || {Gap} || {Weighted("coalesce(description, '')", 'C')}";

    /// <summary>What the parent typed in <c>@Text</c>, matched as whole words or as Serbian word forms.</summary>
    public static readonly string Query =
        $"(websearch_to_tsquery('simple', {Normalize("@Text")}) || websearch_to_tsquery('serbian', {Normalize("@Text")}))";

    /// <summary>
    /// Lowercase Latin without diacritics, by the same letters as <c>UrlSlug</c>, except that "dj" becomes "d", so "đ",
    /// "dj" and "d" are equal. Takes SQL, never a value. Only immutable functions, as a generated column needs.
    /// </summary>
    public static string Normalize(string expression)
    {
        // Letters past the end of the second list are dropped: ъ, ь and the apostrophes
        string sql = $"""
            translate(lower({expression}), 'абвгдђежзијклмнопрстћуфхцчшйыэđъь''’', 'abvgddezzijklmnoprstcufhccsjied')
            """;

        foreach ((string cyrillic, string latin) in LetterPairs)
        {
            sql = $"replace({sql}, '{cyrillic}', '{latin}')";
        }

        return $"""replace(regexp_replace(normalize({sql}, NFKD), '[\u0300-\u036f]', '', 'g'), 'dj', 'd')""";
    }

    private static (string Cyrillic, string Latin)[] LetterPairs =>
        [("љ", "lj"), ("њ", "nj"), ("џ", "dz"), ("я", "ja"), ("ю", "ju"), ("ё", "jo"), ("щ", "sc")];

    // "simple" keeps whole words, because "serbian" cuts some base forms differently ("liman" and "limanu")
    private static string Weighted(string expression, char weight) =>
        $"setweight(to_tsvector('simple', {Normalize(expression)}) || {Gap} || to_tsvector('serbian', {Normalize(expression)}), '{weight}')";
}
