using System.Net;
using System.Text;
using Amazon.Runtime;
using Amazon.S3;
using AwesomeAssertions;
using KidsPartyVenue.Infrastructure.Storage;
using Microsoft.Extensions.Options;
using NSubstitute;

namespace KidsPartyVenue.IntegrationTests.Storage;

/// <summary>Against an S3-compatible server, with Cloudflare's purge API replaced. Needs no database.</summary>
public sealed class R2FileStorageTests(S3MockFixture s3) : IClassFixture<S3MockFixture>
{
    private const string AccessKeyId = "the-access-key-id";
    private const string SecretAccessKey = "the-secret-access-key";
    private const string PurgeToken = "the-purge-token";
    private const string Accepted = """{"success":true,"errors":[],"messages":[],"result":{"id":"1"}}""";

    private readonly string _key = $"providers/{Guid.CreateVersion7()}/800.webp";
    private readonly HttpClient _httpClient = new();

    [Fact]
    public async Task Save_ShouldStoreTheBytes_WithTypeAndCaching()
    {
        // Arrange
        R2FileStorage storage = CreateStorage(new StubHttpHandler(Accept));
        byte[] content = [1, 2, 3, 0, 255];

        // Act
        await storage.SaveAsync(_key, new MemoryStream(content));

        // Assert
        HttpResponseMessage stored = await GetStoredAsync();
        (await stored.Content.ReadAsByteArrayAsync()).Should().Equal(content);
        stored.Content.Headers.ContentType!.ToString().Should().Be("image/webp");
        stored.Headers.GetValues("Cache-Control").Should().Equal("public, max-age=31536000, immutable");
    }

    [Fact]
    public async Task Save_ShouldThrowAndKeepTheFile_WhenKeyExists()
    {
        // Arrange
        R2FileStorage storage = CreateStorage(new StubHttpHandler(Accept));
        await storage.SaveAsync(_key, new MemoryStream([1]));

        // Act
        Func<Task> act = () => storage.SaveAsync(_key, new MemoryStream([2]));

        // Assert
        (await act.Should().ThrowAsync<AmazonS3Exception>())
            .Which.StatusCode.Should().Be(HttpStatusCode.PreconditionFailed);
        (await (await GetStoredAsync()).Content.ReadAsByteArrayAsync()).Should().Equal(1);
    }

    [Fact]
    public async Task Save_ShouldLeaveNothing_WhenTheStreamFails()
    {
        // Arrange
        R2FileStorage storage = CreateStorage(new StubHttpHandler(Accept));
        var content = new CallbackStream([1, 2, 3], onEnd: () => throw new InvalidOperationException("broken"));

        // Act
        Func<Task> act = () => storage.SaveAsync(_key, content);

        // Assert
        await act.Should().ThrowAsync<InvalidOperationException>();
        (await GetStoredAsync()).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Save_ShouldLeaveNothing_WhenCancelled()
    {
        // Arrange
        R2FileStorage storage = CreateStorage(new StubHttpHandler(Accept));
        using var cancellation = new CancellationTokenSource();
        var content = new CallbackStream([1, 2, 3], onEnd: cancellation.Cancel);

        // Act
        Func<Task> act = () => storage.SaveAsync(_key, content, cancellation.Token);

        // Assert
        await act.Should().ThrowAsync<OperationCanceledException>();
        (await GetStoredAsync()).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    /// <summary>The test server accepts what R2 refuses, so this looks at the request itself, over https as on a server.</summary>
    [Fact]
    public async Task Save_ShouldSendWhatR2Supports()
    {
        // Arrange
        var r2 = new StubHttpHandler(() => new HttpResponseMessage(HttpStatusCode.OK));
        R2FileStorage storage = CreateStorage(
            new StubHttpHandler(Accept), "https://account.eu.r2.cloudflarestorage.com", new StubS3ClientFactory(r2));

        // Act
        await storage.SaveAsync(_key, new MemoryStream([1, 2, 3]));

        // Assert
        StubHttpRequest request = r2.Requests.Should().ContainSingle().Which;
        new Uri(request.Url).GetLeftPart(UriPartial.Path).Should()
            .Be($"https://account.eu.r2.cloudflarestorage.com/{S3MockFixture.Bucket}/{_key}");
        request.Headers["If-None-Match"].Should().Be("*");
        request.Headers["Authorization"].Should().Contain("/auto/s3/aws4_request");
        request.Headers["x-amz-content-sha256"].Should().NotStartWith("STREAMING");
        request.Headers.Keys.Should().NotContain(name => name.StartsWith("x-amz-checksum") || name == "x-amz-trailer");
        request.Body.Should().Be("\u0001\u0002\u0003");
    }

    [Fact]
    public async Task Delete_ShouldRemoveTheFileAndPurgeItsUrl_AndAllowARetry()
    {
        // Arrange
        var cloudflare = new StubHttpHandler(Accept);
        R2FileStorage storage = CreateStorage(cloudflare);
        await storage.SaveAsync(_key, new MemoryStream([1]));

        // Act
        await storage.DeleteAsync(_key);
        HttpStatusCode afterDelete = (await GetStoredAsync()).StatusCode;
        await storage.DeleteAsync(_key);

        // Assert
        afterDelete.Should().Be(HttpStatusCode.NotFound);
        cloudflare.Requests.Should().HaveCount(2).And.AllSatisfy(request =>
        {
            request.Method.Should().Be(HttpMethod.Post);
            request.Url.Should().Be("https://api.cloudflare.com/client/v4/zones/zone-1/purge_cache");
            request.Headers["Authorization"].Should().Be($"Bearer {PurgeToken}");
            request.Body.Should().Be($$"""{"files":["https://media.example.test/{{_key}}"]}""");
        });
    }

    [Theory]
    [InlineData(HttpStatusCode.Forbidden, """{"success":false,"errors":[{"code":10000,"message":"Authentication error"}]}""")]
    [InlineData(HttpStatusCode.TooManyRequests, "")]
    [InlineData(HttpStatusCode.OK, """{"success":false,"errors":[]}""")]
    public async Task Delete_ShouldThrowWithoutSecrets_WhenThePurgeIsRefused(HttpStatusCode status, string body)
    {
        // Arrange
        R2FileStorage storage = CreateStorage(new StubHttpHandler(() => Respond(status, body)));

        // Act
        Func<Task> act = () => storage.DeleteAsync(_key);

        // Assert
        (await act.Should().ThrowAsync<HttpRequestException>())
            .Which.ToString().Should().Contain(_key).And.NotContainAny(PurgeToken, AccessKeyId, SecretAccessKey);
    }

    [Fact]
    public async Task Delete_ShouldThrow_WhenThePurgeTimesOut()
    {
        // Arrange
        R2FileStorage storage = CreateStorage(new StubHttpHandler(() => throw new TaskCanceledException("timeout")));

        // Act
        Func<Task> act = () => storage.DeleteAsync(_key);

        // Assert
        await act.Should().ThrowAsync<TaskCanceledException>();
    }

    [Fact]
    public async Task Delete_ShouldNotPurge_WhenTheDeleteFails()
    {
        // Arrange
        var cloudflare = new StubHttpHandler(Accept);
        var r2 = new StubHttpHandler(() => new HttpResponseMessage(HttpStatusCode.Forbidden));
        R2FileStorage storage = CreateStorage(cloudflare, "https://r2.example.test", new StubS3ClientFactory(r2));

        // Act
        Func<Task> act = () => storage.DeleteAsync(_key);

        // Assert
        (await act.Should().ThrowAsync<AmazonS3Exception>())
            .Which.ToString().Should().NotContainAny(PurgeToken, AccessKeyId, SecretAccessKey);
        cloudflare.Requests.Should().BeEmpty();
    }

    [Theory]
    [InlineData("https://media.example.test")]
    [InlineData("https://media.example.test/")]
    public void GetUrl_ShouldJoinWithOneSlash(string baseUrl)
    {
        // Act
        string url = CreateStorage(new StubHttpHandler(Accept), baseUrl: baseUrl).GetUrl(_key);

        // Assert
        url.Should().Be($"https://media.example.test/{_key}");
    }

    [Theory]
    [MemberData(nameof(LocalFileStorageTests.InvalidKeys), MemberType = typeof(LocalFileStorageTests))]
    public async Task AllMethods_ShouldThrow_WhenKeyIsInvalid(string key)
    {
        // Arrange
        var cloudflare = new StubHttpHandler(Accept);
        var r2 = new StubHttpHandler(() => new HttpResponseMessage(HttpStatusCode.OK));
        R2FileStorage storage = CreateStorage(cloudflare, "https://r2.example.test", new StubS3ClientFactory(r2));

        // Act
        Func<Task> save = () => storage.SaveAsync(key, new MemoryStream([1]));
        Func<Task> delete = () => storage.DeleteAsync(key);
        Action getUrl = () => storage.GetUrl(key);

        // Assert
        await save.Should().ThrowAsync<ArgumentException>();
        await delete.Should().ThrowAsync<ArgumentException>();
        getUrl.Should().Throw<ArgumentException>();
        r2.Requests.Should().BeEmpty();
        cloudflare.Requests.Should().BeEmpty();
    }

    private static HttpResponseMessage Accept() => Respond(HttpStatusCode.OK, Accepted);

    private static HttpResponseMessage Respond(HttpStatusCode status, string body) =>
        new(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") };

    private Task<HttpResponseMessage> GetStoredAsync() => _httpClient.GetAsync($"{s3.Url}/{S3MockFixture.Bucket}/{_key}");

    private R2FileStorage CreateStorage(
        StubHttpHandler cloudflare,
        string? serviceUrl = null,
        HttpClientFactory? s3ClientFactory = null,
        string baseUrl = "https://media.example.test")
    {
        IOptions<MediaOptions> options = Options.Create(new MediaOptions
        {
            Storage = MediaStorage.R2,
            BaseUrl = baseUrl,
            R2 = new R2Options
            {
                ServiceUrl = serviceUrl ?? s3.Url,
                Bucket = S3MockFixture.Bucket,
                AccessKeyId = AccessKeyId,
                SecretAccessKey = SecretAccessKey,
                ZoneId = "zone-1",
                PurgeToken = PurgeToken
            }
        });
        IHttpClientFactory httpClientFactory = Substitute.For<IHttpClientFactory>();
        httpClientFactory.CreateClient(Arg.Any<string>()).Returns(_ => new HttpClient(cloudflare, disposeHandler: false));

        return new R2FileStorage(
            StorageExtensions.CreateR2Client(options.Value.R2, s3ClientFactory),
            new CloudflareCache(httpClientFactory, options),
            options);
    }

    private sealed class StubS3ClientFactory(StubHttpHandler handler) : HttpClientFactory
    {
        public override HttpClient CreateHttpClient(IClientConfig clientConfig) => new(handler, disposeHandler: false);
    }
}
