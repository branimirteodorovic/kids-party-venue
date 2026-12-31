namespace KidsPartyVenue.Application.Invitations.OpenInvitation;

internal interface IInvitedProfileLookup
{
    /// <summary>The city and district names are in the request language.</summary>
    Task<InvitedProfileResponse> GetAsync(Guid providerId, CancellationToken cancellationToken);
}
