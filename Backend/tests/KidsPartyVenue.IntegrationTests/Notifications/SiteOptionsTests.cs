using AwesomeAssertions;
using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Domain.Localization;
using KidsPartyVenue.Infrastructure.Notifications;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.IntegrationTests.Notifications;

public sealed class SiteOptionsTests
{
    [Theory]
    [InlineData("https://example.test", Language.Sr, "https://example.test/panel/profil")]
    [InlineData("https://example.test/", Language.En, "https://example.test/en/panel/profil")]
    [InlineData("http://localhost:4200", Language.Ru, "http://localhost:4200/ru/panel/profil")]
    public void PanelProfileUrl_ShouldHaveTheLanguagePrefix(string baseUrl, Language language, string expected)
    {
        // Arrange
        using ServiceProvider provider = CreateServices(baseUrl);
        provider.GetRequiredService<IStartupValidator>().Validate();

        // Act
        ISiteInfo site = provider.GetRequiredService<ISiteInfo>();

        // Assert
        site.GetPanelProfileUrl(language).Should().Be(expected);
        site.SupportAddress.Should().Be("support@example.test");
    }

    [Theory]
    [InlineData(Language.Sr, "https://example.test/potvrda-imejla")]
    [InlineData(Language.Ru, "https://example.test/ru/potvrda-imejla")]
    public void EmailConfirmationUrl_ShouldCarryUserAndToken(Language language, string expectedPage)
    {
        // Arrange
        using ServiceProvider provider = CreateServices("https://example.test/");
        var userId = Guid.CreateVersion7();

        // Act
        string url = provider.GetRequiredService<ISiteInfo>().GetEmailConfirmationUrl(language, userId, "a-b_c");

        // Assert
        url.Should().Be($"{expectedPage}?userId={userId}&token=a-b_c");
    }

    [Theory]
    [InlineData(Language.Sr, "https://example.test/nova-lozinka")]
    [InlineData(Language.En, "https://example.test/en/nova-lozinka")]
    public void PasswordResetUrl_ShouldCarryUserAndToken(Language language, string expectedPage)
    {
        // Arrange
        using ServiceProvider provider = CreateServices("https://example.test/");
        var userId = Guid.CreateVersion7();

        // Act
        string url = provider.GetRequiredService<ISiteInfo>().GetPasswordResetUrl(language, userId, "a-b_c");

        // Assert
        url.Should().Be($"{expectedPage}?userId={userId}&token=a-b_c");
    }

    [Theory]
    [InlineData(Language.Sr, "https://example.test/preuzmi-profil")]
    [InlineData(Language.En, "https://example.test/en/preuzmi-profil")]
    [InlineData(Language.Ru, "https://example.test/ru/preuzmi-profil")]
    public void InvitationUrl_ShouldCarryTheToken(Language language, string expectedPage)
    {
        // Arrange
        using ServiceProvider provider = CreateServices("https://example.test/");

        // Act
        string url = provider.GetRequiredService<ISiteInfo>().GetInvitationUrl(language, "a-b_c");

        // Assert
        url.Should().Be($"{expectedPage}?token=a-b_c");
    }

    [Theory]
    [InlineData("")]
    [InlineData("example.test")]
    [InlineData("/panel")]
    [InlineData("ftp://example.test")]
    [InlineData("https://example.test?a=b")]
    [InlineData("https://example.test/#top")]
    public void Validation_ShouldFail_WhenBaseUrlIsInvalid(string baseUrl)
    {
        // Arrange
        using ServiceProvider provider = CreateServices(baseUrl);

        // Act
        Action act = () => provider.GetRequiredService<IStartupValidator>().Validate();

        // Assert
        act.Should().Throw<OptionsValidationException>();
    }

    private static ServiceProvider CreateServices(string baseUrl)
    {
        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Email:Host"] = "smtp.example.test",
                ["Email:Port"] = "587",
                ["Email:FromAddress"] = "no-reply@example.test",
                ["Email:SupportAddress"] = "support@example.test",
                ["Site:BaseUrl"] = baseUrl
            })
            .Build();
        var services = new ServiceCollection();
        services.AddSingleton(configuration);
        services.AddNotifications();

        return services.BuildServiceProvider();
    }
}
