using System.Collections.Concurrent;
using KidsPartyVenue.Application.Abstractions.Search;
using KidsPartyVenue.Domain;

namespace KidsPartyVenue.IntegrationTests.Search;

/// <summary>Records every text it is given and answers it without a model.</summary>
internal sealed class FakeVenueQueryParser : IVenueQueryParser
{
    public ConcurrentQueue<VenueQueryText> Queries { get; } = [];

    public Result<ParsedVenueQuery> Answer { get; set; } = new ParsedVenueQuery();

    public Task<Result<ParsedVenueQuery>> ParseAsync(VenueQueryText query, CancellationToken cancellationToken = default)
    {
        Queries.Enqueue(query);

        return Task.FromResult(Answer);
    }
}
