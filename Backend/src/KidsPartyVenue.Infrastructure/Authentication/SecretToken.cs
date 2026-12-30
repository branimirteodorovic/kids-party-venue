using System.Buffers.Text;
using System.Security.Cryptography;
using System.Text;

namespace KidsPartyVenue.Infrastructure.Authentication;

/// <summary>Random tokens that are stored only as a hash. They are too long to guess, so a plain SHA-256 is enough.</summary>
internal static class SecretToken
{
    public static string Create() => Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(32));

    public static string Hash(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
