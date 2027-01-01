using KidsPartyVenue.Domain;

namespace KidsPartyVenue.Application.Abstractions.Search;

/// <summary>Finds the search filters in a parent's own words.</summary>
public interface IVenueQueryParser
{
    /// <summary>
    /// The answer comes from a language model, so check it like a request before using it. Every failure, a timeout
    /// included, is <c>SearchErrors.ParsingFailed</c>.
    /// </summary>
    Task<Result<ParsedVenueQuery>> ParseAsync(VenueQueryText query, CancellationToken cancellationToken = default);
}
