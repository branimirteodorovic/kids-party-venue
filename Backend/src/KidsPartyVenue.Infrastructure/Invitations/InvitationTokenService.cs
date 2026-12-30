using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Infrastructure.Authentication;

namespace KidsPartyVenue.Infrastructure.Invitations;

internal sealed class InvitationTokenService : IInvitationTokenService
{
    public string CreateToken() => SecretToken.Create();

    public string Hash(string token) => SecretToken.Hash(token);
}
