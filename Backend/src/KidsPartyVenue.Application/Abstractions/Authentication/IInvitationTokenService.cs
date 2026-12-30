namespace KidsPartyVenue.Application.Abstractions.Authentication;

/// <summary>Creates the secret in an invitation link, and the hash it is stored and found by.</summary>
public interface IInvitationTokenService
{
    string CreateToken();

    string Hash(string token);
}
