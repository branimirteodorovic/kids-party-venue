using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Containers;

namespace KidsPartyVenue.IntegrationTests.Storage;

/// <summary>A server that speaks the S3 API and, like R2, refuses a conditional save to a used key.</summary>
public sealed class S3MockFixture : IAsyncLifetime
{
    public const string Bucket = "media";
    private const ushort HttpPort = 9090;

    private readonly IContainer _container = new ContainerBuilder("adobe/s3mock:5.2.3")
        .WithEnvironment("COM_ADOBE_TESTING_S3MOCK_STORE_INITIAL_BUCKETS", Bucket)
        .WithPortBinding(HttpPort, true)
        .WithWaitStrategy(Wait.ForUnixContainer().UntilHttpRequestIsSucceeded(r => r.ForPort(HttpPort).ForPath("/favicon.ico")))
        .Build();

    public string Url => $"http://{_container.Hostname}:{_container.GetMappedPublicPort(HttpPort)}";

    public Task InitializeAsync() => _container.StartAsync();

    public Task DisposeAsync() => _container.DisposeAsync().AsTask();
}
