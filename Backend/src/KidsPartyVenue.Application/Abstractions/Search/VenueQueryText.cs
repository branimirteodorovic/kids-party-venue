using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Abstractions.Search;

/// <summary>
/// Everything a parser is given: the parent's text, the language of the site, and the districts and amenities it can choose
/// from, named in that language.
/// </summary>
public sealed record VenueQueryText(
    string Text,
    Language Language,
    IReadOnlyList<VenueQueryOption> Districts,
    IReadOnlyList<VenueQueryOption> Amenities)
{
    // The text can hold a name or a phone number, so it never ends up in a log through this record
    public override string ToString() => nameof(VenueQueryText);
}
