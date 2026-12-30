using KidsPartyVenue.Application.Notifications;
using KidsPartyVenue.Domain.Notifications;
using Microsoft.Extensions.DependencyInjection;

namespace KidsPartyVenue.Infrastructure.Notifications;

internal static class NotificationExtensions
{
    internal static IServiceCollection AddNotifications(this IServiceCollection services)
    {
        services.AddOptions<EmailOptions>()
            .BindConfiguration(EmailOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddScoped<INotificationRepository, NotificationRepository>();
        services.AddScoped<INotificationChannel, EmailNotificationChannel>();

        return services;
    }
}
