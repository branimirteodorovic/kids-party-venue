using System.Data.Common;
using Dapper;
using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Data;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Engagement;

namespace KidsPartyVenue.Application.Engagement.RecordEvents;

internal sealed class RecordEventsCommandHandler(
    IDbConnectionFactory dbConnectionFactory,
    IEngagementEventRepository engagementEventRepository,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider) : ICommandHandler<RecordEventsCommand>
{
    private const string VisibleSql = $"""
        SELECT p.id
        FROM providers p
        WHERE p.id = ANY(@ProviderIds) AND {ProviderSql.PubliclyVisible};
        """;

    public async Task<Result> Handle(RecordEventsCommand command, CancellationToken cancellationToken)
    {
        HashSet<Guid> visibleIds = await GetVisibleProvidersAsync(command, cancellationToken);
        DateTime utcNow = dateTimeProvider.UtcNow;

        List<EngagementEvent> events = [];
        foreach (EngagementEventInput input in command.Events.Where(e => visibleIds.Contains(e.ProviderId)))
        {
            Result<EngagementEvent> result = EngagementEvent.Create(input.ProviderId, input.Type, input.Position, utcNow);
            if (result.IsFailure)
            {
                return Result.Failure(result.Error);
            }

            events.Add(result.Value);
        }

        if (events.Count > 0)
        {
            engagementEventRepository.InsertRange(events);
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }

        return Result.Success();
    }

    // Closes its connection before the unit of work takes one
    private async Task<HashSet<Guid>> GetVisibleProvidersAsync(RecordEventsCommand command, CancellationToken cancellationToken)
    {
        await using DbConnection dbConnection = await dbConnectionFactory.OpenConnectionAsync();

        return
        [
            .. await dbConnection.QueryAsync<Guid>(new CommandDefinition(
                VisibleSql,
                new { ProviderIds = command.Events.Select(e => e.ProviderId).Distinct().ToArray() },
                cancellationToken: cancellationToken))
        ];
    }
}
