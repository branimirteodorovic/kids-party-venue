namespace KidsPartyVenue.IntegrationTests.Storage;

/// <summary>Gives its content, then runs the callback when the reader asks for more.</summary>
internal sealed class CallbackStream(byte[] content, Action onEnd) : MemoryStream(content)
{
    public override async Task CopyToAsync(Stream destination, int bufferSize, CancellationToken cancellationToken)
    {
        await base.CopyToAsync(destination, bufferSize, cancellationToken);
        await destination.FlushAsync(cancellationToken);
        onEnd();
        cancellationToken.ThrowIfCancellationRequested();
    }
}
