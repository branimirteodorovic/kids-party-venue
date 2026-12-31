using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers.SearchProviders;
using KidsPartyVenue.Domain.Localization;

namespace KidsPartyVenue.Application.Providers.LogSearch;

/// <summary>
/// Records a search whose results a parent has seen. The same search ID refines the entry, unless it found nothing.
/// The text of the search is not part of it: only <paramref name="HasText"/> says there was one.
/// </summary>
public sealed record LogSearchCommand(
    Guid SearchId,
    SearchProvidersQuery Search,
    bool HasText,
    Language Language,
    int ResultCount) : ICommand;
