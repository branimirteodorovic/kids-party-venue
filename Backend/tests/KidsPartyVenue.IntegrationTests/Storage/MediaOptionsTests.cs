using AwesomeAssertions;
using KidsPartyVenue.Infrastructure.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.IntegrationTests.Storage;

public sealed class MediaOptionsTests
{
    private static readonly Dictionary<string, string?> Local = new()
    {
        ["Media:Storage"] = "Local",
        ["Media:LocalPath"] = "media",
        ["Media:BaseUrl"] = "http://localhost:5233/media"
    };

    private static readonly Dictionary<string, string?> R2 = new()
    {
        ["Media:Storage"] = "R2",
        ["Media:BaseUrl"] = "https://media.example.test",
        ["Media:R2:ServiceUrl"] = "https://account.eu.r2.cloudflarestorage.com",
        ["Media:R2:Bucket"] = "media",
        ["Media:R2:AccessKeyId"] = "id",
        ["Media:R2:SecretAccessKey"] = "secret",
        ["Media:R2:ZoneId"] = "zone",
        ["Media:R2:PurgeToken"] = "token"
    };

    [Theory]
    [InlineData("Local", "Media:BaseUrl", "http://localhost:5233/media")]
    [InlineData("Local", "Media:BaseUrl", "https://media.example.test/")]
    [InlineData("R2", "Media:BaseUrl", "https://media.example.test/")]
    [InlineData("R2", "Media:LocalPath", "")]
    public void Validation_ShouldPass_WhenSettingsAreValid(string storage, string setting, string value)
    {
        // Act
        Action act = () => Validate(storage, setting, value);

        // Assert
        act.Should().NotThrow();
    }

    [Theory]
    [InlineData("Local", "Media:Storage", "")]
    [InlineData("Local", "Media:Storage", "5")]
    [InlineData("Local", "Media:LocalPath", "")]
    [InlineData("Local", "Media:BaseUrl", "")]
    [InlineData("Local", "Media:BaseUrl", "media.example.test")]
    [InlineData("Local", "Media:BaseUrl", "/media")]
    [InlineData("Local", "Media:BaseUrl", "ftp://media.example.test")]
    [InlineData("Local", "Media:BaseUrl", "https://media.example.test?a=b")]
    [InlineData("Local", "Media:BaseUrl", "https://media.example.test/#top")]
    [InlineData("R2", "Media:BaseUrl", "")]
    [InlineData("R2", "Media:BaseUrl", "http://media.example.test")]
    [InlineData("R2", "Media:R2:ServiceUrl", "")]
    [InlineData("R2", "Media:R2:ServiceUrl", "account.r2.cloudflarestorage.com")]
    [InlineData("R2", "Media:R2:ServiceUrl", "http://account.r2.cloudflarestorage.com")]
    [InlineData("R2", "Media:R2:ServiceUrl", "https://account.r2.cloudflarestorage.com/media")]
    [InlineData("R2", "Media:R2:Bucket", "")]
    [InlineData("R2", "Media:R2:AccessKeyId", "")]
    [InlineData("R2", "Media:R2:SecretAccessKey", "")]
    [InlineData("R2", "Media:R2:ZoneId", "")]
    [InlineData("R2", "Media:R2:PurgeToken", "")]
    public void Validation_ShouldFail_WhenASettingIsInvalid(string storage, string setting, string value)
    {
        // Act
        Action act = () => Validate(storage, setting, value);

        // Assert
        act.Should().Throw<OptionsValidationException>();
    }

    [Fact]
    public void Validation_ShouldFail_WhenStorageIsMissingOrUnknown()
    {
        // Act
        Action missing = () => Validate("Local", "Media:Storage", null);
        Action unknown = () => Validate("Local", "Media:Storage", "Azure");

        // Assert
        missing.Should().Throw<OptionsValidationException>();
        // The configuration binder refuses it before the validation
        unknown.Should().Throw<InvalidOperationException>();
    }

    private static void Validate(string storage, string setting, string? value)
    {
        var settings = new Dictionary<string, string?>(storage == "R2" ? R2 : Local) { [setting] = value };
        IConfiguration configuration = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
        var services = new ServiceCollection();
        services.AddSingleton(configuration);
        services.AddFileStorage();
        using ServiceProvider provider = services.BuildServiceProvider();

        provider.GetRequiredService<IStartupValidator>().Validate();
    }
}
