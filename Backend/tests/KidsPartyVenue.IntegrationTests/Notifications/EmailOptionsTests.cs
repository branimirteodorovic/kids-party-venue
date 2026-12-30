using AwesomeAssertions;
using KidsPartyVenue.Infrastructure.Notifications;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.IntegrationTests.Notifications;

public sealed class EmailOptionsTests
{
    [Fact]
    public void Validation_ShouldPass_AndDefaultToStartTlsAndFifteenSeconds()
    {
        // Act
        Action act = () => Validate([]);

        // Assert
        act.Should().NotThrow();
        var defaults = new EmailOptions();
        defaults.Security.Should().Be(EmailSecurity.StartTls);
        defaults.TimeoutSeconds.Should().Be(15);
    }

    [Theory]
    [InlineData("Email:Host", "")]
    [InlineData("Email:Port", "0")]
    [InlineData("Email:FromAddress", "")]
    [InlineData("Email:FromAddress", "not-an-address")]
    [InlineData("Email:UserName", "mailer")]
    [InlineData("Email:SupportAddress", "")]
    [InlineData("Email:SupportAddress", "not-an-address")]
    public void Validation_ShouldFail_WhenConfigurationIsIncomplete(string key, string value)
    {
        // Act
        Action act = () => Validate(new Dictionary<string, string?> { [key] = value });

        // Assert
        act.Should().Throw<OptionsValidationException>();
    }

    /// <summary>Runs what the host runs at startup, on valid settings with these changes.</summary>
    private static void Validate(Dictionary<string, string?> changes)
    {
        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Email:Host"] = "smtp.example.test",
                ["Email:Port"] = "587",
                ["Email:FromAddress"] = "no-reply@example.test",
                ["Email:SupportAddress"] = "support@example.test",
                ["Site:BaseUrl"] = "https://example.test"
            })
            .AddInMemoryCollection(changes)
            .Build();
        var services = new ServiceCollection();
        services.AddSingleton(configuration);
        services.AddNotifications();
        using ServiceProvider provider = services.BuildServiceProvider();

        provider.GetRequiredService<IStartupValidator>().Validate();
    }
}
