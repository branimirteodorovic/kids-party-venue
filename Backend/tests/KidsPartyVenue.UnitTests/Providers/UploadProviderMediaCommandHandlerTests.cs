using AwesomeAssertions;
using KidsPartyVenue.Application.Abstractions.Authentication;
using KidsPartyVenue.Application.Abstractions.Data;
using KidsPartyVenue.Application.Abstractions.Imaging;
using KidsPartyVenue.Application.Abstractions.Storage;
using KidsPartyVenue.Application.Authorization;
using KidsPartyVenue.Application.Caching;
using KidsPartyVenue.Application.Clock;
using KidsPartyVenue.Application.Providers.UploadProviderMedia;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.Geography;
using KidsPartyVenue.Domain.Providers;
using Microsoft.Extensions.Logging.Abstractions;
using NSubstitute;
using NSubstitute.ExceptionExtensions;

namespace KidsPartyVenue.UnitTests.Providers;

/// <summary>What happens to the files when an upload doesn't make it; the rest is tested through HTTP.</summary>
public sealed class UploadProviderMediaCommandHandlerTests
{
    private static readonly DateTime UtcNow = DateTime.UtcNow;

    private readonly Provider _provider = Provider.Create(
        "igraonica-zeka", "Igraonica Zeka", ProviderCategory.Venue, null, "Bulevar oslobođenja 1", Guid.CreateVersion7(), null,
        cityHasDistricts: false, GeoCoordinate.Create(45.2389, 19.8441).Value, null, isClaimed: true, UtcNow).Value;

    private readonly IProviderMediaStateLookup _stateLookup = Substitute.For<IProviderMediaStateLookup>();
    private readonly IProviderRepository _repository = Substitute.For<IProviderRepository>();
    private readonly IImageProcessor _imageProcessor = Substitute.For<IImageProcessor>();
    private readonly RecordingStorage _storage = new();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly ITransaction _transaction = Substitute.For<ITransaction>();
    private readonly UploadProviderMediaCommandHandler _handler;

    public UploadProviderMediaCommandHandlerTests()
    {
        _stateLookup.FindAsync(_provider.Id, Arg.Any<CancellationToken>()).Returns(new ProviderMediaState(ProviderStatus.Draft, 0));
        _repository.GetByIdWithLockAsync(_provider.Id, Arg.Any<CancellationToken>()).Returns(_provider);
        IReadOnlyList<ImageVariant> variants = ImageVariant.Sizes.Select(size => new ImageVariant(size, size, size, [1])).ToList();
        _imageProcessor.ProcessAsync(Arg.Any<Stream>(), Arg.Any<CancellationToken>()).Returns(Result.Success(variants));
        _unitOfWork.BeginTransactionAsync(Arg.Any<CancellationToken>()).Returns(_transaction);
        IDateTimeProvider clock = Substitute.For<IDateTimeProvider>();
        clock.UtcNow.Returns(UtcNow);
        IPermissionService permissionService = Substitute.For<IPermissionService>();
        permissionService.GetProviderMembershipsAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(new Dictionary<Guid, ProviderMemberRole>());

        _handler = new UploadProviderMediaCommandHandler(
            _stateLookup, _repository, _imageProcessor, _storage, _unitOfWork, clock, Substitute.For<ICacheService>(),
            Substitute.For<IUserContext>(), permissionService, NullLogger<UploadProviderMediaCommandHandler>.Instance);
    }

    [Fact]
    public async Task Handle_ShouldKeepTheFiles_WhenUploadSucceeds()
    {
        // Act
        Result<UploadProviderMediaResponse> result = await HandleAsync();

        // Assert
        result.IsSuccess.Should().BeTrue();
        _storage.Files.Should().BeEquivalentTo(
            ImageVariant.Sizes.Select(size => $"providers/{_provider.Id}/{result.Value.Media.Id}/{size}.webp"));
    }

    [Theory]
    [InlineData(ProviderStatus.PendingReview, 0, "Providers.InReview")]
    [InlineData(ProviderStatus.Draft, ProviderMedia.MaxCount, "Providers.TooManyMedia")]
    public async Task Handle_ShouldFailBeforeProcessing_WhenProfileTakesNoPhotos(ProviderStatus status, int count, string errorCode)
    {
        // Arrange
        _stateLookup.FindAsync(_provider.Id, Arg.Any<CancellationToken>()).Returns(new ProviderMediaState(status, count));

        // Act
        Result<UploadProviderMediaResponse> result = await HandleAsync();

        // Assert
        result.Error.Code.Should().Be(errorCode);
        await _imageProcessor.DidNotReceiveWithAnyArgs().ProcessAsync(default!, default);
    }

    [Fact]
    public async Task Handle_ShouldDeleteTheFiles_WhenLastPlaceIsTakenMeanwhile()
    {
        // Arrange: the early check still saw room
        _provider.AddPhotos(UtcNow, ProviderMedia.MaxCount);

        // Act
        Result<UploadProviderMediaResponse> result = await HandleAsync();

        // Assert
        result.Error.Should().Be(ProviderErrors.TooManyMedia);
        ShouldHaveSavedAndDeletedAllFiles();
    }

    [Fact]
    public async Task Handle_ShouldDeleteTheFiles_WhenSavingTheRowFails()
    {
        // Arrange
        _unitOfWork.SaveChangesAsync(Arg.Any<CancellationToken>()).ThrowsAsync(new InvalidOperationException("Simulated"));

        // Act
        Func<Task> act = () => HandleAsync();

        // Assert
        await act.Should().ThrowAsync<InvalidOperationException>().WithMessage("Simulated");
        ShouldHaveSavedAndDeletedAllFiles();
        await _transaction.DidNotReceiveWithAnyArgs().CommitAsync(default);
    }

    [Fact]
    public async Task Handle_ShouldDeleteTheFiles_WhenRequestIsCancelledBetweenFiles()
    {
        // Arrange
        using var cancellation = new CancellationTokenSource();
        _storage.AfterSave = cancellation.Cancel;

        // Act
        Func<Task> act = () => HandleAsync(cancellation.Token);

        // Assert
        await act.Should().ThrowAsync<OperationCanceledException>();
        _storage.SavedCount.Should().Be(1);
        _storage.Files.Should().BeEmpty();
    }

    [Fact]
    public async Task Handle_ShouldReportTheRealError_WhenFilesCannotBeDeletedEither()
    {
        // Arrange
        _unitOfWork.SaveChangesAsync(Arg.Any<CancellationToken>()).ThrowsAsync(new InvalidOperationException("Simulated"));
        _storage.FailDeletes = true;

        // Act
        Func<Task> act = () => HandleAsync();

        // Assert
        await act.Should().ThrowAsync<InvalidOperationException>().WithMessage("Simulated");
    }

    [Fact]
    public async Task Handle_ShouldKeepTheFiles_WhenCommitFails()
    {
        // Arrange: the row may be saved all the same, and must not point to missing files
        _transaction.CommitAsync(Arg.Any<CancellationToken>()).ThrowsAsync(new IOException("Connection lost"));

        // Act
        Func<Task> act = () => HandleAsync();

        // Assert
        await act.Should().ThrowAsync<IOException>();
        _storage.Files.Should().HaveCount(ImageVariant.Sizes.Count);
    }

    private Task<Result<UploadProviderMediaResponse>> HandleAsync(CancellationToken cancellationToken = default) =>
        _handler.Handle(new UploadProviderMediaCommand(_provider.Id, Stream.Null), cancellationToken);

    private void ShouldHaveSavedAndDeletedAllFiles()
    {
        _storage.SavedCount.Should().Be(ImageVariant.Sizes.Count);
        _storage.Files.Should().BeEmpty();
    }

    private sealed class RecordingStorage : IFileStorage
    {
        public HashSet<string> Files { get; } = [];

        public int SavedCount { get; private set; }

        public Action? AfterSave { get; set; }

        public bool FailDeletes { get; set; }

        public Task SaveAsync(string key, Stream content, CancellationToken cancellationToken = default)
        {
            cancellationToken.ThrowIfCancellationRequested();
            Files.Add(key).Should().BeTrue();
            SavedCount++;
            AfterSave?.Invoke();

            return Task.CompletedTask;
        }

        public Task DeleteAsync(string key, CancellationToken cancellationToken = default)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (FailDeletes)
            {
                throw new IOException("Simulated delete failure");
            }

            Files.Remove(key);

            return Task.CompletedTask;
        }

        public string GetUrl(string key) => $"https://media.test/{key}";
    }
}
