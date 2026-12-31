using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using AwesomeAssertions;
using KidsPartyVenue.IntegrationTests.Abstractions;
using KidsPartyVenue.IntegrationTests.Users;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Middleware;

/// <summary>A request the framework can't read has an error code everywhere, because the frontend translates errors by code.</summary>
public sealed class BadRequestTests(IntegrationTestWebAppFactory factory) : BaseIntegrationTest(factory)
{
    private readonly IntegrationTestWebAppFactory _factory = factory;

    [Theory]
    [InlineData("Development", "malformed JSON")]
    [InlineData("Development", "missing file")]
    [InlineData("Production", "malformed JSON")]
    [InlineData("Production", "wrong JSON type")]
    [InlineData("Production", "empty body")]
    [InlineData("Production", "unreadable query value")]
    [InlineData("Production", "missing file")]
    public async Task UnreadableRequest_ShouldReturnBadRequestWithCode(string environment, string problem)
    {
        // Arrange
        await using WebApplicationFactory<Program> host = _factory.WithWebHostBuilder(builder => builder
            .UseEnvironment(environment)
            // Required outside Development, where appsettings.Development.json isn't read
            .UseSetting("Email:Host", "smtp.example.test")
            .UseSetting("Email:FromAddress", "no-reply@example.test")
            .UseSetting("Email:SupportAddress", "support@example.test")
            .UseSetting("Site:BaseUrl", "https://example.test")
            .UseSetting("Media:Storage", "Local")
            .UseSetting("Media:BaseUrl", "https://media.example.test"));
        using HttpClient client = host.CreateClient(new WebApplicationFactoryClientOptions
        {
            HandleCookies = false,
            BaseAddress = new Uri("http://localhost/api/")
        });
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", await AdminTokenAsync(client));
        using HttpRequestMessage request = CreateRequest(problem);

        // Act
        HttpResponseMessage response = await client.SendAsync(request);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        ProblemDetails? body = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        body!.Title.Should().Be("General.BadRequest");
        body.Status.Should().Be(400);
    }

    private static HttpRequestMessage CreateRequest(string problem)
    {
        string provider = $"providers/{Guid.CreateVersion7()}";

        return problem switch
        {
            "malformed JSON" => Post("auth/login", new StringContent("{bad", Encoding.UTF8, "application/json")),
            "wrong JSON type" => Post("auth/login", JsonContent.Create(new { email = 5, password = "password1" })),
            "empty body" => Post("auth/login", new StringContent(string.Empty, Encoding.UTF8, "application/json")),
            "unreadable query value" => new HttpRequestMessage(
                HttpMethod.Delete, $"{provider}/offerings/{Guid.CreateVersion7()}?version=abc"),
            "missing file" => Post($"{provider}/media", new MultipartFormDataContent { { new StringContent("text"), "other" } }),
            _ => throw new ArgumentOutOfRangeException(nameof(problem))
        };
    }

    private static HttpRequestMessage Post(string path, HttpContent content) => new(HttpMethod.Post, path) { Content = content };

    // The admin in the database has the first host's password; a later host would generate another one
    private async Task<string> AdminTokenAsync(HttpClient client)
    {
        IConfiguration configuration = _factory.Services.GetRequiredService<IConfiguration>();
        HttpResponseMessage response = await client.LoginAsync(configuration["Seed:AdminEmail"]!, configuration["Seed:AdminPassword"]!);
        response.EnsureSuccessStatusCode();

        return (await response.Content.ReadFromJsonAsync<LoginResponse>())!.AccessToken;
    }
}
