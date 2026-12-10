using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Exceptions;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Offerings;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Offerings.UpdateOffering;

internal sealed class UpdateOfferingCommandHandler(
    IProviderRepository providerRepository,
    IOfferingRepository offeringRepository,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider,
    ICacheService cacheService) : ICommandHandler<UpdateOfferingCommand, OfferingVersionResponse>
{
    public async Task<Result<OfferingVersionResponse>> Handle(UpdateOfferingCommand command, CancellationToken cancellationToken)
    {
        Provider? provider = await providerRepository.GetByIdAsync(command.ProviderId, cancellationToken);
        if (provider is null)
        {
            return Result.Failure<OfferingVersionResponse>(ProviderErrors.NotFound);
        }

        // Another provider's offering is not found, so the route's membership check can't be used to reach it
        Offering? offering = await offeringRepository.GetByIdAsync(command.OfferingId, cancellationToken);
        if (offering is null || offering.ProviderId != provider.Id || offering.IsArchived)
        {
            return Result.Failure<OfferingVersionResponse>(OfferingErrors.NotFound);
        }

        if (offeringRepository.GetVersion(offering) != command.Version)
        {
            return Result.Failure<OfferingVersionResponse>(OfferingErrors.ConcurrencyConflict);
        }

        Result result = offering.Change(provider, command.Terms, dateTimeProvider.UtcNow);
        if (result.IsFailure)
        {
            return Result.Failure<OfferingVersionResponse>(result.Error);
        }

        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (ConcurrencyConflictException)
        {
            return Result.Failure<OfferingVersionResponse>(OfferingErrors.ConcurrencyConflict);
        }

        await cacheService.RemoveByTagAsync(ProviderCache.Tag(provider.Id), cancellationToken);

        return new OfferingVersionResponse(offering.Id, offeringRepository.GetVersion(offering));
    }
}
