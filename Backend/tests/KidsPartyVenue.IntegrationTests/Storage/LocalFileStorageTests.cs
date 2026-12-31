using AwesomeAssertions;
using KidsPartyVenue.Infrastructure.Storage;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;

namespace KidsPartyVenue.IntegrationTests.Storage;

public sealed class LocalFileStorageTests : IDisposable
{
    private const string Key = "providers/a1/b2/800.webp";
    private readonly string _contentRoot = Path.Combine(Path.GetTempPath(), $"storage-tests-{Guid.NewGuid()}");

    public static TheoryData<string> InvalidKeys =>
    [
        "", ".webp", "../a.webp", "a/../b.webp", "/a.webp", "a//b.webp", "a\\b.webp", "A/b.webp", "a/b.WEBP",
        "a/b.html", "a/b.svg", "a/b", "a/b.webp/", "a/b.webp\n", "a b.webp", "č.webp", "c:/a.webp"
    ];

    [Fact]
    public async Task Save_ShouldStoreTheBytes()
    {
        // Arrange
        LocalFileStorage storage = CreateStorage();
        byte[] content = [1, 2, 3, 0, 255];

        // Act
        await storage.SaveAsync(Key, new MemoryStream(content));

        // Assert
        (await File.ReadAllBytesAsync(Path.Combine(storage.RootPath, Key))).Should().Equal(content);
        GetFiles().Should().ContainSingle();
    }

    [Fact]
    public async Task Save_ShouldThrowAndKeepTheFile_WhenKeyExists()
    {
        // Arrange
        LocalFileStorage storage = CreateStorage();
        await storage.SaveAsync(Key, new MemoryStream([1]));

        // Act
        Func<Task> act = () => storage.SaveAsync(Key, new MemoryStream([2]));

        // Assert
        await act.Should().ThrowAsync<IOException>();
        (await File.ReadAllBytesAsync(Path.Combine(storage.RootPath, Key))).Should().Equal(1);
        GetFiles().Should().ContainSingle();
    }

    [Fact]
    public async Task Save_ShouldSucceedOnce_WhenSavesRunAtTheSameTime()
    {
        // Arrange
        LocalFileStorage storage = CreateStorage();
        var bothWritten = new Barrier(2);

        // Act
        Exception?[] errors = await Task.WhenAll(Enumerable.Range(1, 2).Select(i => Task.Run(async () =>
            // Both have written their content before either can take the key
            await Record.ExceptionAsync(() => storage.SaveAsync(
                Key,
                new CallbackStream([(byte)i], onEnd: () => bothWritten.SignalAndWait(TimeSpan.FromSeconds(10))))))));

        // Assert
        errors.Should().ContainSingle(e => e == null);
        errors.Should().ContainSingle(e => e is IOException);
        byte winner = (byte)(Array.IndexOf(errors, null) + 1);
        (await File.ReadAllBytesAsync(Path.Combine(storage.RootPath, Key))).Should().Equal(winner);
        GetFiles().Should().ContainSingle();
    }

    [Fact]
    public async Task Save_ShouldLeaveNothing_WhenTheStreamFails()
    {
        // Arrange
        LocalFileStorage storage = CreateStorage();
        var content = new CallbackStream([1, 2, 3], onEnd: () => throw new InvalidOperationException("broken"));

        // Act
        Func<Task> act = () => storage.SaveAsync(Key, content);

        // Assert
        await act.Should().ThrowAsync<InvalidOperationException>();
        GetFiles().Should().BeEmpty();
    }

    [Fact]
    public async Task Save_ShouldLeaveNothing_WhenCancelled()
    {
        // Arrange
        LocalFileStorage storage = CreateStorage();
        using var cancellation = new CancellationTokenSource();
        var content = new CallbackStream([1, 2, 3], onEnd: cancellation.Cancel);

        // Act
        Func<Task> act = () => storage.SaveAsync(Key, content, cancellation.Token);

        // Assert
        await act.Should().ThrowAsync<OperationCanceledException>();
        GetFiles().Should().BeEmpty();
    }

    [Fact]
    public async Task Delete_ShouldRemoveTheFile_AndAllowARetry()
    {
        // Arrange
        LocalFileStorage storage = CreateStorage();
        await storage.SaveAsync(Key, new MemoryStream([1]));

        // Act
        await storage.DeleteAsync(Key);
        Func<Task> again = () => storage.DeleteAsync(Key);
        Func<Task> unknownFolder = () => storage.DeleteAsync("unknown/folder/800.webp");

        // Assert
        GetFiles().Should().BeEmpty();
        await again.Should().NotThrowAsync();
        await unknownFolder.Should().NotThrowAsync();
    }

    [Theory]
    [InlineData("https://media.example.test")]
    [InlineData("https://media.example.test/")]
    public void GetUrl_ShouldJoinWithOneSlash(string baseUrl)
    {
        // Act
        string url = CreateStorage(baseUrl).GetUrl(Key);

        // Assert
        url.Should().Be($"https://media.example.test/{Key}");
    }

    [Theory]
    [MemberData(nameof(InvalidKeys))]
    public async Task AllMethods_ShouldThrow_WhenKeyIsInvalid(string key)
    {
        // Arrange
        LocalFileStorage storage = CreateStorage();

        // Act
        Func<Task> save = () => storage.SaveAsync(key, new MemoryStream([1]));
        Func<Task> delete = () => storage.DeleteAsync(key);
        Action getUrl = () => storage.GetUrl(key);

        // Assert
        await save.Should().ThrowAsync<ArgumentException>();
        await delete.Should().ThrowAsync<ArgumentException>();
        getUrl.Should().Throw<ArgumentException>();
        GetFiles().Should().BeEmpty();
    }

    [Fact]
    public void Constructor_ShouldCreateTheFolder_UnderTheContentRoot()
    {
        // Act
        LocalFileStorage storage = CreateStorage();

        // Assert
        storage.RootPath.Should().Be(Path.Combine(_contentRoot, "media"));
        Directory.Exists(storage.RootPath).Should().BeTrue();
    }

    public void Dispose()
    {
        if (Directory.Exists(_contentRoot))
        {
            Directory.Delete(_contentRoot, recursive: true);
        }
    }

    private string[] GetFiles() => Directory.GetFiles(_contentRoot, "*", SearchOption.AllDirectories);

    private LocalFileStorage CreateStorage(string baseUrl = "https://media.example.test") => new(
        Options.Create(new MediaOptions { LocalPath = "media", BaseUrl = baseUrl }),
        new TestEnvironment { ContentRootPath = _contentRoot });

    private sealed class TestEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Development;
        public string ApplicationName { get; set; } = "Tests";
        public required string ContentRootPath { get; set; }
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    /// <summary>Gives its content, then runs the callback when the reader asks for more.</summary>
    private sealed class CallbackStream(byte[] content, Action onEnd) : MemoryStream(content)
    {
        public override async Task CopyToAsync(Stream destination, int bufferSize, CancellationToken cancellationToken)
        {
            await base.CopyToAsync(destination, bufferSize, cancellationToken);
            await destination.FlushAsync(cancellationToken);
            onEnd();
            cancellationToken.ThrowIfCancellationRequested();
        }
    }
}
