using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using NetTopologySuite.Geometries;

namespace KidsPartyVenue.Infrastructure.Auditing;

/// <summary>
/// Turns the change tracker's pending entries into one set of changes per audited aggregate root.
/// <para>
/// The changes are a JSON object keyed by camelCase property path. A property is <c>{ "new" }</c> when the root is
/// created, <c>{ "old" }</c> when it is deleted and <c>{ "old", "new" }</c> otherwise. Owned types use the navigation as
/// a prefix (<c>bookingPolicy.depositValue</c>), so replacing an owned value reads as property changes. A collection the
/// root owns is <c>{ "added": [...], "removed": [...] }</c>, each item without its link to the root.
/// </para>
/// </summary>
internal static class AuditChangeBuilder
{
    public static IReadOnlyList<AuditChange> Build(IEnumerable<EntityEntry> entries)
    {
        Dictionary<(IEntityType Type, Guid Id), RootChanges> roots = [];

        foreach (EntityEntry entry in entries)
        {
            if (entry.State is not (EntityState.Added or EntityState.Modified or EntityState.Deleted))
            {
                continue;
            }

            Collect(entry, roots);
        }

        List<AuditChange> changes = [];
        foreach (((IEntityType type, Guid id), RootChanges root) in roots)
        {
            JsonObject json = root.ToJson();
            if (json.Count > 0)
            {
                changes.Add(new AuditChange(type.ClrType.Name, id, root.Action, json));
            }
        }

        return changes;
    }

    private static void Collect(EntityEntry entry, Dictionary<(IEntityType, Guid), RootChanges> roots)
    {
        IEntityType type = entry.Metadata;

        if (type.IsAudited())
        {
            GetRoot(roots, type, KeyOf(entry)).SetRoot(entry);
            return;
        }

        if (type.IsOwned())
        {
            (IEntityType rootType, string path) = OwnerPath(type);
            if (rootType.IsAudited())
            {
                IForeignKey ownership = type.FindOwnership()!;
                GetRoot(roots, rootType, ForeignKeyValue(entry, ownership)).AddOwned(path, entry);
            }

            return;
        }

        IForeignKey? link = type.GetForeignKeys().FirstOrDefault(fk =>
            fk.PrincipalEntityType.IsAudited() && fk.PrincipalToDependent is { IsCollection: true });
        if (link is not null)
        {
            GetRoot(roots, link.PrincipalEntityType, ForeignKeyValue(entry, link))
                .AddChild(Camel(link.PrincipalToDependent!.Name), link, entry);
        }
    }

    private static RootChanges GetRoot(Dictionary<(IEntityType, Guid), RootChanges> roots, IEntityType type, Guid id)
    {
        if (!roots.TryGetValue((type, id), out RootChanges? root))
        {
            root = new RootChanges();
            roots.Add((type, id), root);
        }

        return root;
    }

    private static (IEntityType RootType, string Path) OwnerPath(IEntityType ownedType)
    {
        List<string> names = [];
        IEntityType current = ownedType;
        while (current.FindOwnership() is { } ownership)
        {
            names.Insert(0, Camel(ownership.PrincipalToDependent!.Name));
            current = ownership.PrincipalEntityType;
        }

        return (current, string.Join('.', names));
    }

    private static Guid KeyOf(EntityEntry entry)
    {
        IReadOnlyList<IProperty> key = entry.Metadata.FindPrimaryKey()!.Properties;
        if (key.Count != 1)
        {
            throw new InvalidOperationException($"Audited entity {entry.Metadata.DisplayName()} needs a single Guid key.");
        }

        return AsGuid(entry, key[0]);
    }

    // For an owned type this is its owner's key, which is the root's while owned types are table-split into the root
    private static Guid ForeignKeyValue(EntityEntry entry, IForeignKey foreignKey) =>
        AsGuid(entry, foreignKey.Properties[0]);

    private static Guid AsGuid(EntityEntry entry, IProperty property)
    {
        PropertyEntry value = entry.Property(property.Name);
        object? raw = entry.State == EntityState.Deleted ? value.OriginalValue : value.CurrentValue;

        return raw as Guid? ?? throw new InvalidOperationException(
            $"Audited entity {entry.Metadata.DisplayName()} needs a single Guid key.");
    }

    /// <summary>
    /// The properties worth recording on a root or owned type: no keys, concurrency tokens, shadow or ignored properties.
    /// Foreign keys such as the city stay; an owned type's link to its owner is a shadow key.
    /// </summary>
    private static IEnumerable<IProperty> AuditedProperties(IEntityType type) =>
        type.GetProperties().Where(p =>
            !p.IsShadowProperty() && !p.IsKey() && !p.IsConcurrencyToken && !p.IsNotAudited());

    private static Dictionary<string, JsonNode?> Values(EntityEntry entry, IEnumerable<IProperty> properties, bool original) =>
        properties.ToDictionary(
            p => p.Name,
            p => Format(p, original ? entry.Property(p.Name).OriginalValue : entry.Property(p.Name).CurrentValue));

    /// <summary>The stored form: through the value converter (enums as strings, the phone as E.164), points as coordinates.</summary>
    private static JsonNode? Format(IProperty property, object? value)
    {
        if (value is null)
        {
            return null;
        }

        ValueConverter? converter = property.GetValueConverter() ?? property.GetTypeMapping().Converter;
        object? stored = converter is null ? value : converter.ConvertToProvider(value);

        return stored switch
        {
            null => null,
            Point point => new JsonObject { ["latitude"] = point.Y, ["longitude"] = point.X },
            _ => JsonSerializer.SerializeToNode(stored, stored.GetType())
        };
    }

    private static string Camel(string name) => JsonNamingPolicy.CamelCase.ConvertName(name);

    private sealed class RootChanges
    {
        private readonly Dictionary<string, (JsonNode? Old, JsonNode? New)> _properties = [];
        private readonly Dictionary<string, (JsonArray Added, JsonArray Removed)> _children = [];

        public AuditAction Action { get; private set; } = AuditAction.Updated;

        public void SetRoot(EntityEntry entry)
        {
            Action = entry.State switch
            {
                EntityState.Added => AuditAction.Created,
                EntityState.Deleted => AuditAction.Deleted,
                _ => AuditAction.Updated
            };

            AddValues(string.Empty, entry);
        }

        /// <summary>
        /// Owned values collected per property, so a replaced instance (the old one deleted, the new one added) and a
        /// modified one both come out as old and new values.
        /// </summary>
        public void AddOwned(string path, EntityEntry entry) => AddValues(path + ".", entry);

        public void AddChild(string name, IForeignKey link, EntityEntry entry)
        {
            if (!_children.TryGetValue(name, out (JsonArray Added, JsonArray Removed) lists))
            {
                lists = ([], []);
                _children.Add(name, lists);
            }

            List<IProperty> properties = entry.Metadata.GetProperties()
                .Where(p => !p.IsShadowProperty() && !link.Properties.Contains(p) && !p.IsConcurrencyToken && !p.IsNotAudited())
                .ToList();

            JsonNode? Item(bool original)
            {
                Dictionary<string, JsonNode?> values = Values(entry, properties, original);
                if (values.Count == 1)
                {
                    return values.Values.Single();
                }

                var item = new JsonObject();
                foreach ((string key, JsonNode? value) in values)
                {
                    item[Camel(key)] = value;
                }

                return item;
            }

            switch (entry.State)
            {
                case EntityState.Added:
                    lists.Added.Add(Item(original: false));
                    break;
                case EntityState.Deleted:
                    lists.Removed.Add(Item(original: true));
                    break;
                default:
                    JsonNode? before = Item(original: true);
                    JsonNode? after = Item(original: false);
                    if (!JsonNode.DeepEquals(before, after))
                    {
                        lists.Removed.Add(before);
                        lists.Added.Add(after);
                    }

                    break;
            }
        }

        public JsonObject ToJson()
        {
            var json = new JsonObject();

            foreach ((string path, (JsonNode? old, JsonNode? @new)) in _properties)
            {
                JsonObject? change = Action switch
                {
                    AuditAction.Created when @new is not null => new JsonObject { ["new"] = @new },
                    AuditAction.Deleted when old is not null => new JsonObject { ["old"] = old },
                    AuditAction.Updated when !JsonNode.DeepEquals(old, @new) => new JsonObject { ["old"] = old, ["new"] = @new },
                    _ => null
                };

                if (change is not null)
                {
                    json[path] = change;
                }
            }

            foreach ((string name, (JsonArray added, JsonArray removed)) in _children)
            {
                var change = new JsonObject();
                if (added.Count > 0)
                {
                    change["added"] = added;
                }

                if (removed.Count > 0)
                {
                    change["removed"] = removed;
                }

                if (change.Count > 0)
                {
                    json[name] = change;
                }
            }

            return json;
        }

        private void AddValues(string prefix, EntityEntry entry)
        {
            List<IProperty> properties = AuditedProperties(entry.Metadata).ToList();
            Dictionary<string, JsonNode?> old = entry.State == EntityState.Added ? [] : Values(entry, properties, original: true);
            Dictionary<string, JsonNode?> @new = entry.State == EntityState.Deleted ? [] : Values(entry, properties, original: false);

            foreach (IProperty property in properties)
            {
                string path = prefix + Camel(property.Name);
                _properties.TryGetValue(path, out (JsonNode? Old, JsonNode? New) current);

                // A replaced owned instance arrives as two entries: the deleted one gives the old values, the added one the new
                _properties[path] = (
                    old.TryGetValue(property.Name, out JsonNode? before) ? before : current.Old,
                    @new.TryGetValue(property.Name, out JsonNode? after) ? after : current.New);
            }
        }
    }
}
