using System.Net;
using AwesomeAssertions;
using KidsPartyVenue.Application.Abstractions.Storage;
using KidsPartyVenue.Infrastructure.Storage;
using KidsPartyVenue.IntegrationTests.Abstractions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Storage;

public sealed class MediaServingTests(IntegrationTestWebAppFactory factory) : BaseIntegrationTest(factory)
{
    private readonly IntegrationTestWebAppFactory _factory = factory;
    private readonly IFileStorage _storage = factory.Services.GetRequiredService<IFileStorage>();
    private readonly string _rootPath = factory.Services.GetRequiredService<LocalFileStorage>().RootPath;

    [Fact]
    public async Task Get_ShouldReturnTheFile_WithImmutableCaching()
    {
        // Arrange
        string key = await SaveAsync([1, 2, 3]);

        // Act
        HttpResponseMessage response = await HttpClient.GetAsync($"/media/{key}");

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        (await response.Content.ReadAsByteArrayAsync()).Should().Equal(1, 2, 3);
        response.Content.Headers.ContentType!.ToString().Should().Be("image/webp");
        response.Headers.GetValues("Cache-Control").Should().Equal("public, max-age=31536000, immutable");
        response.Headers.GetValues("X-Content-Type-Options").Should().Equal("nosniff");
    }

    [Fact]
    public async Task Get_ShouldReturnNotModified_WhenTheBrowserHasTheFile()
    {
        // Arrange
        string key = await SaveAsync([1, 2, 3]);
        HttpResponseMessage first = await HttpClient.GetAsync($"/media/{key}");
        using var request = new HttpRequestMessage(HttpMethod.Get, $"/media/{key}");
        request.Headers.IfNoneMatch.Add(first.Headers.ETag!);

        // Act
        HttpResponseMessage response = await HttpClient.SendAsync(request);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.NotModified);
    }

    [Fact]
    public async Task Get_ShouldReturnNotFound_AfterTheFileIsDeleted()
    {
        // Arrange
        string key = await SaveAsync([1]);
        await _storage.DeleteAsync(key);

        // Act
        HttpResponseMessage response = await HttpClient.GetAsync($"/media/{key}");

        // Assert
        ShouldBeNotFound(response);
    }

    [Fact]
    public async Task Get_ShouldReturnNotFound_WhenPathIsNotAStoredFile()
    {
        // Arrange
        string key = await SaveAsync([1]);
        string folder = key[..key.LastIndexOf('/')];
        string outside = $"outside-{Guid.NewGuid()}.webp";
        string outsidePath = Path.Combine(_rootPath, "..", outside);
        await File.WriteAllBytesAsync(outsidePath, [1]);
        await File.WriteAllBytesAsync(Path.Combine(_rootPath, ".hidden.webp"), [1]);
        await File.WriteAllBytesAsync(Path.Combine(_rootPath, "page.html"), [1]);

        try
        {
            string[] paths =
            [
                "/media/", $"/media/{folder}", $"/media/{folder}/", "/media/.hidden.webp", "/media/page.html",
                $"/media/%2e%2e/{outside}", $"/media/..%2f{outside}", $"/media/..%5c{outside}"
            ];

            foreach (string path in paths)
            {
                // Act
                HttpResponseMessage response = await HttpClient.GetAsync(path);

                // Assert
                ShouldBeNotFound(response, path);
            }
        }
        finally
        {
            File.Delete(outsidePath);
        }
    }

    [Fact]
    public async Task Get_ShouldReturnNotFound_WhenFilesAreInR2()
    {
        // Arrange
        string key = await SaveAsync([1]);
        string unusedPath = Path.Combine(_rootPath, "..", $"unused-{Guid.NewGuid()}");
        await using WebApplicationFactory<Program> host = _factory.WithWebHostBuilder(builder => builder
            .UseSetting("Media:Storage", "R2")
            .UseSetting("Media:LocalPath", unusedPath)
            .UseSetting("Media:BaseUrl", "https://media.example.test")
            .UseSetting("Media:R2:ServiceUrl", "https://r2.example.test")
            .UseSetting("Media:R2:Bucket", "media")
            .UseSetting("Media:R2:AccessKeyId", "id")
            .UseSetting("Media:R2:SecretAccessKey", "secret")
            .UseSetting("Media:R2:ZoneId", "zone")
            .UseSetting("Media:R2:PurgeToken", "token"));
        using HttpClient client = host.CreateClient();

        // Act
        HttpResponseMessage response = await client.GetAsync($"/media/{key}");

        // Assert
        ShouldBeNotFound(response);
        host.Services.GetRequiredService<IFileStorage>().Should().BeOfType<R2FileStorage>();
        Directory.Exists(unusedPath).Should().BeFalse();
    }

    private static void ShouldBeNotFound(HttpResponseMessage response, string path = "")
    {
        response.StatusCode.Should().Be(HttpStatusCode.NotFound, path);
        response.Headers.CacheControl.Should().BeNull(path);
    }

    private async Task<string> SaveAsync(byte[] content)
    {
        string key = $"tests/{Guid.CreateVersion7()}/400.webp";
        await _storage.SaveAsync(key, new MemoryStream(content));

        return key;
    }
}
