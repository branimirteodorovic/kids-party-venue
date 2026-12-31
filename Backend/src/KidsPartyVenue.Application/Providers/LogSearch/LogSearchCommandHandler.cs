using System.Data.Common;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Data;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers.SearchProviders;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.LogSearch;

internal sealed class LogSearchCommandHandler(
    IDbConnectionFactory dbConnectionFactory,
    ISearchLogRepository searchLogRepository,
    IDateTimeProvider dateTimeProvider) : ICommandHandler<LogSearchCommand>
{
    public async Task<Result> Handle(LogSearchCommand command, CancellationToken cancellationToken)
    {
        Result<SearchPlace> place = await ResolvePlaceAsync(command.Search, cancellationToken);
        if (place.IsFailure)
        {
            return Result.Failure(place.Error);
        }

        SearchProvidersQuery search = command.Search;
        Result<SearchLogEntry> entry = SearchLogEntry.Create(
            command.SearchId,
            place.Value.CityId,
            search.Category,
            new SearchLogFilters
            {
                DistrictIds = place.Value.DistrictIds,
                AmenityIds = place.Value.AmenityIds,
                Ages = search.Ages,
                Children = search.Children,
                Adults = search.Adults,
                OwnCake = search.OwnCake,
                OwnFood = search.OwnFood,
                PricePerChildFrom = search.PricePerChildFrom,
                PricePerChildTo = search.PricePerChildTo,
                Budget = search.Budget,
                HasText = command.HasText
            },
            command.Language,
            command.ResultCount,
            dateTimeProvider.UtcNow);
        if (entry.IsFailure)
        {
            return Result.Failure(entry.Error);
        }

        await searchLogRepository.AddOrReplaceAsync(entry.Value, cancellationToken);

        return Result.Success();
    }

    // Closes its connection before the repository takes one
    private async Task<Result<SearchPlace>> ResolvePlaceAsync(SearchProvidersQuery search, CancellationToken cancellationToken)
    {
        await using DbConnection dbConnection = await dbConnectionFactory.OpenConnectionAsync();

        return await SearchPlace.ResolveAsync(dbConnection, search, cancellationToken);
    }
}
