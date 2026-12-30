using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Invitations;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Application.Invitations.OpenInvitation;

internal sealed class OpenInvitationCommandHandler(
    IProviderInvitationRepository invitationRepository,
    IProviderRepository providerRepository,
    IInvitationTokenService tokenService,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider) : ICommandHandler<OpenInvitationCommand, OpenInvitationResponse>
{
    public async Task<Result<OpenInvitationResponse>> Handle(OpenInvitationCommand command, CancellationToken cancellationToken)
    {
        ProviderInvitation? invitation = await invitationRepository.GetByTokenHashAsync(
            tokenService.Hash(command.Token), cancellationToken);
        if (invitation is null)
        {
            return Result.Failure<OpenInvitationResponse>(InvitationErrors.InvalidToken);
        }

        DateTime utcNow = dateTimeProvider.UtcNow;
        Result result = invitation.Open(utcNow);
        if (result.IsFailure)
        {
            return Result.Failure<OpenInvitationResponse>(result.Error);
        }

        Provider? provider = await providerRepository.GetByIdAsync(invitation.ProviderId, cancellationToken);
        if (provider is null)
        {
            return Result.Failure<OpenInvitationResponse>(InvitationErrors.InvalidToken);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);

        OpenedInvitationStatus status = invitation.GetStatus(utcNow) == InvitationStatus.Expired
            ? OpenedInvitationStatus.Expired
            : OpenedInvitationStatus.Active;

        return new OpenInvitationResponse(provider.Name, status, invitation.ExpiresAtUtc);
    }
}
