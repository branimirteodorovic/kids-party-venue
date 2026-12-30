using System.Net;
using System.Net.Http.Json;
using System.Net.Sockets;
using AwesomeAssertions;
using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Containers;
using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Infrastructure.Notifications;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.IntegrationTests.Notifications;

/// <summary>Against a real mail server, which shows the email as a recipient would get it. Needs no database.</summary>
public sealed class EmailNotificationChannelTests : IAsyncLifetime
{
    private const ushort SmtpPort = 1025;
    private const ushort HttpPort = 8025;

    private readonly IContainer _mailpit = new ContainerBuilder("axllent/mailpit:v1.35.1")
        // Refuses every other recipient
        .WithEnvironment("MP_SMTP_ALLOWED_RECIPIENTS", "@example\\.test$")
        .WithPortBinding(SmtpPort, true)
        .WithPortBinding(HttpPort, true)
        .WithWaitStrategy(Wait.ForUnixContainer().UntilHttpRequestIsSucceeded(r => r.ForPort(HttpPort).ForPath("/readyz")))
        .Build();

    public Task InitializeAsync() => _mailpit.StartAsync();

    public Task DisposeAsync() => _mailpit.DisposeAsync().AsTask();

    [Theory]
    [InlineData("Profil „Čarobna žurka“ je odobren", "Zdravo,\n\npregledali smo profil i odobrili ga: šđčćž ŠĐČĆŽ.\n\nSlavljenik.rs")]
    [InlineData("Профиль «Чаробна журка» одобрен", "Здравствуйте!\n\nМы проверили профиль и одобрили его.\n\nSlavljenik.rs")]
    public async Task SendAsync_ShouldDeliverBothVersions(string subject, string body)
    {
        // Arrange
        EmailNotificationChannel channel = CreateChannel(_mailpit.Hostname, _mailpit.GetMappedPublicPort(SmtpPort));
        string html = $"<!DOCTYPE html><html><body><p>{subject}</p></body></html>";
        var message = new NotificationMessage(Guid.CreateVersion7(), "ana@example.test", subject, body, html);

        // Act
        await channel.SendAsync(message, CancellationToken.None);

        // Assert
        MailpitMessage received = await GetReceivedAsync();
        string source = await GetSourceAsync(received.ID);
        source.Should().Contain("multipart/alternative");
        source.IndexOf("text/plain", StringComparison.Ordinal).Should().BePositive()
            .And.BeLessThan(source.IndexOf("text/html", StringComparison.Ordinal));
        received.From.Should().Be(new MailpitAddress("Slavljenik.rs", "no-reply@example.test"));
        received.To.Should().ContainSingle().Which.Address.Should().Be("ana@example.test");
        received.Subject.Should().Be(subject);
        received.Text.ReplaceLineEndings("\n").TrimEnd().Should().Be(body);
        received.HTML.Trim().Should().Be(html);
        received.ReplyTo.Should().ContainSingle().Which.Address.Should().Be("support@example.test");
        received.MessageID.Should().Be($"{message.NotificationId:N}@example.test");
    }

    [Fact]
    public async Task SendAsync_ShouldDeliverPlainText_WhenThereIsNoHtml()
    {
        // Arrange
        EmailNotificationChannel channel = CreateChannel(_mailpit.Hostname, _mailpit.GetMappedPublicPort(SmtpPort));

        // Act
        await channel.SendAsync(
            new NotificationMessage(Guid.CreateVersion7(), "ana@example.test", "Naslov", "Tekst", null), CancellationToken.None);

        // Assert
        MailpitMessage received = await GetReceivedAsync();
        received.Text.TrimEnd().Should().Be("Tekst");
        received.HTML.Should().BeEmpty();
    }

    [Fact]
    public async Task SendAsync_ShouldThrowWithoutTheAddress_WhenServerRefusesTheRecipient()
    {
        // Arrange
        EmailNotificationChannel channel = CreateChannel(_mailpit.Hostname, _mailpit.GetMappedPublicPort(SmtpPort));
        var message = new NotificationMessage(Guid.CreateVersion7(), "ana@refused.test", "Naslov", "Tekst", null);

        // Act
        Func<Task> act = () => channel.SendAsync(message, CancellationToken.None);

        // Assert
        (await act.Should().ThrowAsync<InvalidOperationException>())
            .WithMessage($"The mail server refused notification {message.NotificationId}: RecipientNotAccepted, status 5*")
            .Which.ToString().Should().NotContain("ana@refused.test");
    }

    [Fact]
    public async Task SendAsync_ShouldTimeOut_WhenServerNeverAnswers()
    {
        // Arrange: connections are accepted by the system, but nobody ever writes the greeting
        using var silentServer = new TcpListener(IPAddress.Loopback, 0);
        silentServer.Start();
        EmailNotificationChannel channel = CreateChannel("127.0.0.1", ((IPEndPoint)silentServer.LocalEndpoint).Port, timeoutSeconds: 1);

        // Act
        Func<Task> act = () => channel.SendAsync(
            new NotificationMessage(Guid.CreateVersion7(), "ana@example.test", "Naslov", "Tekst", null), CancellationToken.None);

        // Assert
        await act.Should().ThrowAsync<TimeoutException>().WaitAsync(TimeSpan.FromSeconds(10));
    }

    private HttpClient CreateHttpClient() =>
        new() { BaseAddress = new Uri($"http://{_mailpit.Hostname}:{_mailpit.GetMappedPublicPort(HttpPort)}/api/v1/") };

    /// <summary>The email as it was sent, headers and parts included.</summary>
    private async Task<string> GetSourceAsync(string id)
    {
        using HttpClient http = CreateHttpClient();

        return await http.GetStringAsync($"message/{id}/raw");
    }

    private async Task<MailpitMessage> GetReceivedAsync()
    {
        using HttpClient http = CreateHttpClient();
        MailpitList list = (await http.GetFromJsonAsync<MailpitList>("messages"))!;
        string id = list.Messages.Should().ContainSingle().Subject.ID;

        return (await http.GetFromJsonAsync<MailpitMessage>($"message/{id}"))!;
    }

    private static EmailNotificationChannel CreateChannel(string host, int port, int timeoutSeconds = 15) =>
        new(
            Options.Create(new EmailOptions
            {
                Host = host,
                Port = port,
                Security = EmailSecurity.None,
                FromAddress = "no-reply@example.test",
                FromName = "Slavljenik.rs",
                SupportAddress = "support@example.test",
                TimeoutSeconds = timeoutSeconds
            }),
            NullLogger<EmailNotificationChannel>.Instance);

    private sealed record MailpitList(List<MailpitSummary> Messages);

    private sealed record MailpitSummary(string ID);

    private sealed record MailpitAddress(string Name, string Address);

    private sealed record MailpitMessage(
        string ID, string MessageID, MailpitAddress From, List<MailpitAddress> To, List<MailpitAddress> ReplyTo, string Subject, string Text, string HTML);
}
