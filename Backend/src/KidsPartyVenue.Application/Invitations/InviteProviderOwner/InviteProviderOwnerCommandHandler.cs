using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Application.Notifications.OwnerInvitation;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Domain.Notifications;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Invitations.InviteProviderOwner;

internal sealed class InviteProviderOwnerCommandHandler(
    IProviderRepository providerRepository,
    IProviderInvitationRepository invitationRepository,
    INotificationRepository notificationRepository,
    IInvitationTokenService tokenService,
    ISiteInfo siteInfo,
    IUserContext userContext,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider) : ICommandHandler<InviteProviderOwnerCommand, InviteProviderOwnerResponse>
{
    public async Task<Result<InviteProviderOwnerResponse>> Handle(
        InviteProviderOwnerCommand command, CancellationToken cancellationToken)
    {
        // The lock makes parallel requests wait, so each one cancels the link of the one before it
        await using ITransaction transaction = await unitOfWork.BeginTransactionAsync(cancellationToken);
        Provider? provider = await providerRepository.GetByIdWithLockAsync(command.ProviderId, cancellationToken);
        if (provider is null)
        {
            return Result.Failure<InviteProviderOwnerResponse>(ProviderErrors.NotFound);
        }

        if (provider.IsClaimed)
        {
            return Result.Failure<InviteProviderOwnerResponse>(ProviderErrors.AlreadyClaimed);
        }

        DateTime utcNow = dateTimeProvider.UtcNow;
        string token = tokenService.CreateToken();
        Result<ProviderInvitation> invitationResult = ProviderInvitation.Create(
            provider.Id, tokenService.Hash(token), command.Email, command.Language, userContext.UserId, utcNow);
        if (invitationResult.IsFailure)
        {
            return Result.Failure<InviteProviderOwnerResponse>(invitationResult.Error);
        }

        ProviderInvitation? earlier = await invitationRepository.GetCurrentAsync(provider.Id, cancellationToken);
        if (earlier is not null)
        {
            // Saved first, because the unique index allows one current invitation at a time
            earlier.Replace(utcNow);
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }

        ProviderInvitation invitation = invitationResult.Value;
        invitationRepository.Insert(invitation);

        string link = siteInfo.GetInvitationUrl(invitation.Language, token);
        if (invitation.Email is not null)
        {
            Result<Notification> notificationResult = CreateNotification(
                invitation.Email, invitation.Language, provider.Name, link, utcNow);
            if (notificationResult.IsFailure)
            {
                return Result.Failure<InviteProviderOwnerResponse>(notificationResult.Error);
            }

            notificationRepository.Insert(notificationResult.Value);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return new InviteProviderOwnerResponse
        {
            Id = invitation.Id,
            ExpiresAtUtc = invitation.ExpiresAtUtc,
            // An emailed link stays between us and the mailbox, so using it proves who owns the address (2.8)
            Link = invitation.Email is null ? link : null
        };
    }

    private Result<Notification> CreateNotification(
        string email, Language language, string providerName, string link, DateTime utcNow)
    {
        NotificationText text = OwnerInvitationText.Create(language, providerName);
        EmailContent content = EmailLayout.Create(
            language, text, new EmailLink(OwnerInvitationText.GetLinkLabel(language), link), siteInfo.SupportAddress);

        return Notification.Create(
            NotificationType.ProviderInvitation,
            NotificationChannel.Email,
            recipientUserId: null,
            email,
            language,
            text.Subject,
            content.Body,
            content.HtmlBody,
            utcNow);
    }
}
