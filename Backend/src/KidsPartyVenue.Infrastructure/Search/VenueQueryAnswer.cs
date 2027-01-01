using System.Text.Json;
using System.Text.Json.Serialization;
using KidsPartyVenue.Application.Abstractions.Search;
using KidsPartyVenue.Domain.Providers;

namespace KidsPartyVenue.Infrastructure.Search;

/// <summary>The JSON the model is asked for.</summary>
internal sealed record VenueQueryAnswer
{
    /// <summary>Numbers have no limits here, because structured output doesn't support them. The prompt states them.</summary>
    private const string SchemaJson = """
        {
          "type": "object",
          "properties": {
            "children": { "type": ["integer", "null"] },
            "adults": { "type": ["integer", "null"] },
            "ages": { "type": "array", "items": { "type": "string", "enum": ["UpTo3", "From4To6", "From7To10", "From11"] } },
            "districts": { "type": "array", "items": { "type": "string" } },
            "amenities": { "type": "array", "items": { "type": "string" } },
            "ownCake": { "type": "boolean" },
            "ownFood": { "type": "boolean" },
            "pricePerChildFrom": { "type": ["integer", "null"] },
            "pricePerChildTo": { "type": ["integer", "null"] },
            "budget": { "type": ["integer", "null"] },
            "notUnderstood": { "type": "array", "items": { "type": "string" } }
          },
          "required": [
            "children", "adults", "ages", "districts", "amenities", "ownCake", "ownFood",
            "pricePerChildFrom", "pricePerChildTo", "budget", "notUnderstood"
          ],
          "additionalProperties": false
        }
        """;

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        NumberHandling = JsonNumberHandling.Strict,
        RespectNullableAnnotations = true,
        Converters = { new JsonStringEnumConverter(namingPolicy: null, allowIntegerValues: false) }
    };

    public static IReadOnlyDictionary<string, JsonElement> Schema { get; } =
        JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(SchemaJson)!;

    public required decimal? Children { get; init; }
    public required decimal? Adults { get; init; }
    public required List<AgeGroup> Ages { get; init; }
    public required List<string> Districts { get; init; }
    public required List<string> Amenities { get; init; }
    public required bool OwnCake { get; init; }
    public required bool OwnFood { get; init; }
    public required decimal? PricePerChildFrom { get; init; }
    public required decimal? PricePerChildTo { get; init; }
    public required decimal? Budget { get; init; }
    public required List<string> NotUnderstood { get; init; }

    /// <summary>Null when the text isn't the JSON the model was asked for.</summary>
    public static ParsedVenueQuery? Read(string json)
    {
        try
        {
            return JsonSerializer.Deserialize<VenueQueryAnswer>(json, JsonOptions)?.ToParsedQuery();
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private ParsedVenueQuery ToParsedQuery() => new()
    {
        Children = ToCount(Children),
        Adults = ToCount(Adults),
        Ages = Ages,
        Districts = Districts,
        Amenities = Amenities,
        OwnCake = OwnCake,
        OwnFood = OwnFood,
        PricePerChildFrom = PricePerChildFrom,
        PricePerChildTo = PricePerChildTo,
        Budget = Budget,
        NotUnderstood = NotUnderstood
    };

    // One absurd number shouldn't cost the parent the other filters
    private static int? ToCount(decimal? value) =>
        value is >= 0 and <= int.MaxValue && decimal.Truncate(value.Value) == value ? (int)value.Value : null;
}
