using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Providers;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Offerings;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Offerings.CreateOffering;

internal sealed class CreateOfferingCommandHandler(
    IProviderRepository providerRepository,
    IOfferingRepository offeringRepository,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider,
    ICacheService cacheService) : ICommandHandler<CreateOfferingCommand, OfferingVersionResponse>
{
    public async Task<Result<OfferingVersionResponse>> Handle(CreateOfferingCommand command, CancellationToken cancellationToken)
    {
        Provider? provider = await providerRepository.GetByIdAsync(command.ProviderId, cancellationToken);
        if (provider is null)
        {
            return Result.Failure<OfferingVersionResponse>(ProviderErrors.NotFound);
        }

        IReadOnlyList<Offering> activeOfferings = await offeringRepository.GetActiveByProviderAsync(provider.Id, cancellationToken);

        Result<Offering> result = Offering.Create(provider, command.Terms, activeOfferings, dateTimeProvider.UtcNow);
        if (result.IsFailure)
        {
            return Result.Failure<OfferingVersionResponse>(result.Error);
        }

        offeringRepository.Insert(result.Value);

        await unitOfWork.SaveChangesAsync(cancellationToken);

        await cacheService.RemoveByTagAsync(ProviderCache.Tag(provider.Id), cancellationToken);

        return new OfferingVersionResponse(result.Value.Id, offeringRepository.GetVersion(result.Value));
    }
}
