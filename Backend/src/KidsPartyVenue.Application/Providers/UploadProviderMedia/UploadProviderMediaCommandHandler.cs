using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Abstractions.Imaging;
using KidsPartyVenue.Application.Abstractions.Storage;
using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Providers;
using Microsoft.Extensions.Logging;

namespace KidsPartyVenue.Application.Providers.UploadProviderMedia;

internal sealed class UploadProviderMediaCommandHandler(
    IProviderMediaStateLookup stateLookup,
    IProviderRepository providerRepository,
    IImageProcessor imageProcessor,
    IFileStorage fileStorage,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider,
    ICacheService cacheService,
    IUserContext userContext,
    IPermissionService permissionService,
    ILogger<UploadProviderMediaCommandHandler> logger)
    : ICommandHandler<UploadProviderMediaCommand, UploadProviderMediaResponse>
{
    public async Task<Result<UploadProviderMediaResponse>> Handle(
        UploadProviderMediaCommand command, CancellationToken cancellationToken)
    {
        // Processing is costly, so ask first; the domain checks again under the lock
        ProviderMediaState? state = await stateLookup.FindAsync(command.ProviderId, cancellationToken);
        if (state is null)
        {
            return Result.Failure<UploadProviderMediaResponse>(ProviderErrors.NotFound);
        }

        Result allowed = Provider.CanAddMedia(state.Status, state.MediaCount);
        if (allowed.IsFailure)
        {
            return Result.Failure<UploadProviderMediaResponse>(allowed.Error);
        }

        Result<IReadOnlyList<ImageVariant>> variants = await imageProcessor.ProcessAsync(command.Photo, cancellationToken);
        if (variants.IsFailure)
        {
            return Result.Failure<UploadProviderMediaResponse>(variants.Error);
        }

        // Only a member's new photo waits for the admin; an admin's own goes live (1.14c)
        IReadOnlyDictionary<Guid, ProviderMemberRole> memberships =
            await permissionService.GetProviderMembershipsAsync(userContext.UserId, cancellationToken);
        bool requiresReview = memberships.ContainsKey(command.ProviderId);

        Guid mediaId = Guid.CreateVersion7();
        bool commitStarted = false;
        try
        {
            // The files first, so a saved row never points to missing ones
            foreach (ImageVariant variant in variants.Value)
            {
                using var content = new MemoryStream(variant.Content, writable: false);
                await fileStorage.SaveAsync(
                    ProviderMediaFiles.Key(command.ProviderId, mediaId, variant.Size), content, cancellationToken);
            }

            // Uploads at the same time wait for each other here, only for as long as the row takes to save
            await using ITransaction transaction = await unitOfWork.BeginTransactionAsync(cancellationToken);
            Provider? provider = await providerRepository.GetByIdWithLockAsync(command.ProviderId, cancellationToken);
            if (provider is null)
            {
                return Result.Failure<UploadProviderMediaResponse>(ProviderErrors.NotFound);
            }

            ImageVariant largest = variants.Value[^1];
            Result<ProviderMedia> media = provider.AddMedia(
                mediaId, largest.Width, largest.Height, requiresReview, dateTimeProvider.UtcNow);
            if (media.IsFailure)
            {
                return Result.Failure<UploadProviderMediaResponse>(media.Error);
            }

            await unitOfWork.SaveChangesAsync(cancellationToken);

            // A commit that fails may still have saved the row, so from here on the files stay. Not cancellable, because
            // a client that gives up now would leave that same doubt.
            commitStarted = true;
            await transaction.CommitAsync(CancellationToken.None);

            await cacheService.RemoveByTagAsync(ProviderCache.Tag(provider.Id), cancellationToken);

            return new UploadProviderMediaResponse(ToResponse(media.Value), providerRepository.GetVersion(provider));
        }
        finally
        {
            if (!commitStarted)
            {
                await DeleteFilesAsync(command.ProviderId, mediaId);
            }
        }
    }

    private EditorMediaResponse ToResponse(ProviderMedia media) =>
        new ProviderMediaRow
        {
            Id = media.Id,
            Caption = media.Caption,
            Width = media.Width,
            Height = media.Height,
            IsPending = media.IsPending
        }.ToEditorResponse(media.ProviderId, fileStorage);

    // Also when the request was cancelled. A file that can't be deleted is only logged, so it doesn't hide the real error.
    private async Task DeleteFilesAsync(Guid providerId, Guid mediaId)
    {
        foreach (string key in ProviderMediaFiles.Keys(providerId, mediaId))
        {
            try
            {
                await fileStorage.DeleteAsync(key, CancellationToken.None);
            }
            catch (Exception exception)
            {
                logger.LogWarning(exception, "Could not delete {Key} after a failed upload", key);
            }
        }
    }
}
