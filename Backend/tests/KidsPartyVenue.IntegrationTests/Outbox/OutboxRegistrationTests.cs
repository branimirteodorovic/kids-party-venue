using AwesomeAssertions;
using Hangfire;
using Hangfire.Storage;
using KidsPartyVenue.Application;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Infrastructure.Outbox;
using KidsPartyVenue.IntegrationTests.Abstractions;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.IntegrationTests.Outbox;

public sealed class OutboxRegistrationTests(IntegrationTestWebAppFactory factory) : BaseIntegrationTest(factory)
{
    private readonly IntegrationTestWebAppFactory _factory = factory;

    [Theory]
    [InlineData("outbox-process", typeof(ProcessOutboxJob), "*/15 * * * * *")]
    [InlineData("outbox-cleanup", typeof(CleanUpOutboxJob), "0 3 * * *")]
    public void RecurringJob_ShouldBeRegistered_InBelgradeTime(string id, Type jobType, string cron)
    {
        // Arrange
        using IStorageConnection connection = _factory.Services.GetRequiredService<JobStorage>().GetConnection();

        // Act
        RecurringJobDto job = connection.GetRecurringJobs().Single(j => j.Id == id);

        // Assert
        job.Job.Type.Should().Be(jobType);
        job.Cron.Should().Be(cron);
        job.TimeZoneId.Should().Be("Europe/Belgrade");
    }

    [Fact]
    public void AddApplication_ShouldRegisterInternalEventHandlers()
    {
        // Arrange
        var services = new ServiceCollection();

        // Act
        services.AddApplication(typeof(ScannedHandler).Assembly);

        // Assert
        ServiceDescriptor descriptor = services.Should()
            .ContainSingle(d => d.ServiceType == typeof(IDomainEventHandler<ProviderApprovedDomainEvent>)).Subject;
        descriptor.ImplementationType.Should().Be(typeof(ScannedHandler));
        descriptor.Lifetime.Should().Be(ServiceLifetime.Scoped);
    }

    private sealed class ScannedHandler : IDomainEventHandler<ProviderApprovedDomainEvent>
    {
        public Task Handle(ProviderApprovedDomainEvent domainEvent, CancellationToken cancellationToken) => Task.CompletedTask;
    }
}
