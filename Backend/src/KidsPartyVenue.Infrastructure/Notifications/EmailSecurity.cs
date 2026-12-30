namespace KidsPartyVenue.Infrastructure.Notifications;

/// <summary>How the connection to the mail server is encrypted. There is no value that falls back to plain text.</summary>
public enum EmailSecurity
{
    /// <summary>Upgrades a plain connection, and fails when the server can't. Usually port 587.</summary>
    StartTls,

    /// <summary>Encrypted from the start. Usually port 465.</summary>
    Tls,

    /// <summary>Not encrypted; only for a mail server on the development machine.</summary>
    None
}
