using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Domain.Notifications;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using MimeKit;

namespace KidsPartyVenue.Infrastructure.Notifications;

/// <summary>Sends emails over SMTP, with a new connection for each.</summary>
internal sealed class EmailNotificationChannel(
    IOptions<EmailOptions> options,
    ILogger<EmailNotificationChannel> logger) : INotificationChannel
{
    private readonly EmailOptions _options = options.Value;

    public NotificationChannel Channel => NotificationChannel.Email;

    public async Task SendAsync(NotificationMessage message, CancellationToken cancellationToken)
    {
        using MimeMessage email = CreateEmail(message);
        using var client = new SmtpClient();

        // MailKit's own timeout applies to each network operation, not to the total
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(_options.TimeoutSeconds));

        try
        {
            await client.ConnectAsync(_options.Host, _options.Port, ToSocketOptions(_options.Security), timeout.Token);

            if (!string.IsNullOrEmpty(_options.UserName))
            {
                await client.AuthenticateAsync(_options.UserName, _options.Password!, timeout.Token);
            }

            await client.SendAsync(new SmtpSendRequest(email), timeout.Token);
        }
        catch (OperationCanceledException exception) when (!cancellationToken.IsCancellationRequested)
        {
            throw new TimeoutException($"Sending the email took longer than {_options.TimeoutSeconds} seconds.", exception);
        }
        catch (SmtpCommandException exception)
        {
            // The server's answer often quotes the recipient, and this ends up in the outbox and the log. So no inner exception.
            throw new InvalidOperationException(
                $"The mail server refused notification {message.NotificationId}: {exception.ErrorCode}, status {(int)exception.StatusCode}.");
        }

        // The server has accepted the email, so a failed goodbye must not make it go out again
        try
        {
            await client.DisconnectAsync(quit: true, timeout.Token);
        }
        catch (Exception exception)
        {
            logger.LogWarning(exception, "Disconnecting after notification {NotificationId} was sent failed", message.NotificationId);
        }
    }

    private MimeMessage CreateEmail(NotificationMessage message)
    {
        var from = new MailboxAddress(_options.FromName, _options.FromAddress);
        var email = new MimeMessage
        {
            // The same for every attempt, so a mail program can recognize a repeated email
            MessageId = $"{message.NotificationId:N}@{from.Domain}",
            Subject = message.Subject,
            Body = CreateBody(message)
        };
        email.From.Add(from);
        email.ReplyTo.Add(new MailboxAddress(null, _options.SupportAddress));
        email.To.Add(new MailboxAddress(null, message.Address));

        return email;
    }

    private static MimeEntity CreateBody(NotificationMessage message)
    {
        var text = new TextPart("plain") { Text = message.Body };

        // Mail programs show the last version they support, so HTML comes second
        return message.HtmlBody is null
            ? text
            : new MultipartAlternative(text, new TextPart("html") { Text = message.HtmlBody });
    }

    private static SecureSocketOptions ToSocketOptions(EmailSecurity security) =>
        security switch
        {
            EmailSecurity.StartTls => SecureSocketOptions.StartTls,
            EmailSecurity.Tls => SecureSocketOptions.SslOnConnect,
            EmailSecurity.None => SecureSocketOptions.None,
            _ => throw new ArgumentOutOfRangeException(nameof(security), security, "Unsupported email security")
        };
}
