using AwesomeAssertions;
using KidsPartyVenue.Infrastructure.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.IntegrationTests.Storage;

public sealed class MediaOptionsTests
{
    [Theory]
    [InlineData("http://localhost:5233/media")]
    [InlineData("https://media.example.test/")]
    public void Validation_ShouldPass_WhenSettingsAreValid(string baseUrl)
    {
        // Act
        Action act = () => Validate("media", baseUrl);

        // Assert
        act.Should().NotThrow();
    }

    [Theory]
    [InlineData("", "https://media.example.test")]
    [InlineData("media", "")]
    [InlineData("media", "media.example.test")]
    [InlineData("media", "/media")]
    [InlineData("media", "ftp://media.example.test")]
    [InlineData("media", "https://media.example.test?a=b")]
    [InlineData("media", "https://media.example.test/#top")]
    public void Validation_ShouldFail_WhenASettingIsInvalid(string localPath, string baseUrl)
    {
        // Act
        Action act = () => Validate(localPath, baseUrl);

        // Assert
        act.Should().Throw<OptionsValidationException>();
    }

    private static void Validate(string localPath, string baseUrl)
    {
        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Media:LocalPath"] = localPath,
                ["Media:BaseUrl"] = baseUrl
            })
            .Build();
        var services = new ServiceCollection();
        services.AddSingleton(configuration);
        services.AddFileStorage();
        using ServiceProvider provider = services.BuildServiceProvider();

        provider.GetRequiredService<IStartupValidator>().Validate();
    }
}
