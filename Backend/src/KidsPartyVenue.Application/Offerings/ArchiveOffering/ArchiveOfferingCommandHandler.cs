using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Exceptions;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Offerings;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Offerings.ArchiveOffering;

internal sealed class ArchiveOfferingCommandHandler(
    IProviderRepository providerRepository,
    IOfferingRepository offeringRepository,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider,
    ICacheService cacheService) : ICommandHandler<ArchiveOfferingCommand>
{
    public async Task<Result> Handle(ArchiveOfferingCommand command, CancellationToken cancellationToken)
    {
        Provider? provider = await providerRepository.GetByIdAsync(command.ProviderId, cancellationToken);
        if (provider is null)
        {
            return Result.Failure(ProviderErrors.NotFound);
        }

        Offering? offering = await offeringRepository.GetByIdAsync(command.OfferingId, cancellationToken);
        if (offering is null || offering.ProviderId != provider.Id || offering.IsArchived)
        {
            return Result.Failure(OfferingErrors.NotFound);
        }

        if (offeringRepository.GetVersion(offering) != command.Version)
        {
            return Result.Failure(OfferingErrors.ConcurrencyConflict);
        }

        Result result = offering.Archive(provider, dateTimeProvider.UtcNow);
        if (result.IsFailure)
        {
            return result;
        }

        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (ConcurrencyConflictException)
        {
            return Result.Failure(OfferingErrors.ConcurrencyConflict);
        }

        await cacheService.RemoveByTagAsync(ProviderCache.Tag(provider.Id), cancellationToken);

        return Result.Success();
    }
}
