using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Providers.DeleteProviderMedia;

internal sealed class DeleteProviderMediaCommandHandler(
    IProviderRepository providerRepository,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider,
    ICacheService cacheService) : ICommandHandler<DeleteProviderMediaCommand, ProviderVersionResponse>
{
    public async Task<Result<ProviderVersionResponse>> Handle(DeleteProviderMediaCommand command, CancellationToken cancellationToken)
    {
        // The same lock as uploading, so photos can be added and removed at the same time without a conflict
        await using ITransaction transaction = await unitOfWork.BeginTransactionAsync(cancellationToken);
        Provider? provider = await providerRepository.GetByIdWithLockAsync(command.ProviderId, cancellationToken);
        if (provider is null)
        {
            return Result.Failure<ProviderVersionResponse>(ProviderErrors.NotFound);
        }

        Result result = provider.RemoveMedia(command.MediaId, dateTimeProvider.UtcNow);
        if (result.IsFailure)
        {
            return Result.Failure<ProviderVersionResponse>(result.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        await cacheService.RemoveByTagAsync(ProviderCache.Tag(provider.Id), cancellationToken);

        return new ProviderVersionResponse(providerRepository.GetVersion(provider));
    }
}
