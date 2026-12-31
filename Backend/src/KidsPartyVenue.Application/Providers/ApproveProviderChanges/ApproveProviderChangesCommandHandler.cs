using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.ApproveProviderChanges;

internal sealed class ApproveProviderChangesCommandHandler(
    IProviderRepository providerRepository,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider,
    ICacheService cacheService) : ICommandHandler<ApproveProviderChangesCommand, ProviderVersionResponse>
{
    public async Task<Result<ProviderVersionResponse>> Handle(ApproveProviderChangesCommand command, CancellationToken cancellationToken)
    {
        // The same lock as deleting a photo: this saves the photos before the provider, so without it the two could each
        // wait for the other
        await using ITransaction transaction = await unitOfWork.BeginTransactionAsync(cancellationToken);
        Provider? provider = await providerRepository.GetByIdWithLockAsync(command.ProviderId, cancellationToken);
        if (provider is null)
        {
            return Result.Failure<ProviderVersionResponse>(ProviderErrors.NotFound);
        }

        if (providerRepository.GetVersion(provider) != command.Version)
        {
            return Result.Failure<ProviderVersionResponse>(ProviderErrors.ConcurrencyConflict);
        }

        Result result = provider.ApproveChanges(dateTimeProvider.UtcNow);
        if (result.IsFailure)
        {
            return Result.Failure<ProviderVersionResponse>(result.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        // The new name, description and photos are on the public page now
        await cacheService.RemoveByTagAsync(ProviderCache.Tag(provider.Id), cancellationToken);

        return new ProviderVersionResponse(providerRepository.GetVersion(provider));
    }
}
