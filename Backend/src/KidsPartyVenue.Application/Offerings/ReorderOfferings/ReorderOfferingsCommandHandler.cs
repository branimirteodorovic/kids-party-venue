using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Exceptions;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Offerings;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Offerings.ReorderOfferings;

internal sealed class ReorderOfferingsCommandHandler(
    IProviderRepository providerRepository,
    IOfferingRepository offeringRepository,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider,
    ICacheService cacheService) : ICommandHandler<ReorderOfferingsCommand, IReadOnlyList<OfferingVersionResponse>>
{
    public async Task<Result<IReadOnlyList<OfferingVersionResponse>>> Handle(
        ReorderOfferingsCommand command,
        CancellationToken cancellationToken)
    {
        Provider? provider = await providerRepository.GetByIdAsync(command.ProviderId, cancellationToken);
        if (provider is null)
        {
            return Result.Failure<IReadOnlyList<OfferingVersionResponse>>(ProviderErrors.NotFound);
        }

        IReadOnlyList<Offering> activeOfferings = await offeringRepository.GetActiveByProviderAsync(provider.Id, cancellationToken);

        Result result = Offering.Reorder(provider, activeOfferings, command.OfferingIds, dateTimeProvider.UtcNow);
        if (result.IsFailure)
        {
            return Result.Failure<IReadOnlyList<OfferingVersionResponse>>(result.Error);
        }

        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (ConcurrencyConflictException)
        {
            return Result.Failure<IReadOnlyList<OfferingVersionResponse>>(OfferingErrors.ConcurrencyConflict);
        }

        await cacheService.RemoveByTagAsync(ProviderCache.Tag(provider.Id), cancellationToken);

        return activeOfferings
            .OrderBy(o => o.Position)
            .Select(o => new OfferingVersionResponse(o.Id, offeringRepository.GetVersion(o)))
            .ToList();
    }
}
