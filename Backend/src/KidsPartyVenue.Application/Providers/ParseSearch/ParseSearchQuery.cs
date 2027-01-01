using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.ParseSearch;

/// <summary>
/// The search filters in a parent's own words. The city (a slug) and the category come from the page, not from the text.
/// </summary>
public sealed record ParseSearchQuery(string City, ProviderCategory Category, string Text) : IQuery<ParseSearchResponse>
{
    public const int MaxTextLength = 300;

    // The text can hold a name or a phone number, so it never ends up in a log through this record
    public override string ToString() => nameof(ParseSearchQuery);
}
