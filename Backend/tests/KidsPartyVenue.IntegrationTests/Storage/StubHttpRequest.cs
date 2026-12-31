namespace KidsPartyVenue.IntegrationTests.Storage;

internal sealed record StubHttpRequest(
    HttpMethod Method, string Url, IReadOnlyDictionary<string, string> Headers, string Body);
