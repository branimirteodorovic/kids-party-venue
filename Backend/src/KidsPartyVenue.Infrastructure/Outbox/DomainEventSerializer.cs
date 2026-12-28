using System.Collections.Frozen;
using System.Text.Json;
using System.Text.Json.Serialization;
using KidsPartyVenue.Domain;

namespace KidsPartyVenue.Infrastructure.Outbox;

/// <summary>
/// Stores domain events by the name of their record and their properties as JSON. Only the events of the Domain assembly
/// can be read back, so the JSON never decides which class is created.
/// </summary>
public static class DomainEventSerializer
{
    // Stored messages depend on these options, so a change must still read the ones that are waiting
    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Converters = { new JsonStringEnumConverter() },
        // A message with a missing value fails to read instead of handing a handler a default one
        RespectRequiredConstructorParameters = true,
        RespectNullableAnnotations = true
    };

    // Two events with the same name would throw here
    private static readonly FrozenDictionary<string, Type> TypesByName = typeof(IDomainEvent).Assembly.GetTypes()
        .Where(type => type is { IsAbstract: false, IsInterface: false } && type.IsAssignableTo(typeof(IDomainEvent)))
        .ToFrozenDictionary(type => type.Name);

    public static string GetTypeName(IDomainEvent domainEvent) => domainEvent.GetType().Name;

    public static string Serialize(IDomainEvent domainEvent) =>
        JsonSerializer.Serialize(domainEvent, domainEvent.GetType(), Options);

    /// <exception cref="JsonException">The type is unknown or the content doesn't match it.</exception>
    public static IDomainEvent Deserialize(string typeName, string content)
    {
        if (!TypesByName.TryGetValue(typeName, out Type? type))
        {
            throw new JsonException($"Unknown domain event type '{typeName}'.");
        }

        return JsonSerializer.Deserialize(content, type, Options) as IDomainEvent
            ?? throw new JsonException($"The content of a '{typeName}' is null.");
    }
}
