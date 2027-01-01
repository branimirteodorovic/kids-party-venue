# KidsPartyVenue backend

ASP.NET Core (.NET 10) API for finding and booking kids' party venues. Single-deployable clean architecture with CQRS-style vertical slices. Claude is started from the repository root (see [../CLAUDE.md](../CLAUDE.md)). Paths below are relative to `Backend/`, and commands run from there.

## Layout

| Project | Role | References |
|---|---|---|
| `src/KidsPartyVenue.Domain` | Entities, value objects, `Result`/`Error` | nothing |
| `src/KidsPartyVenue.Application` | Commands/queries + handlers, validators, abstractions (`IUnitOfWork`, `IDbConnectionFactory`, `ICacheService`, `IDateTimeProvider`, `IFileStorage`, `IImageProcessor`, `IVenueQueryParser`) | Domain |
| `src/KidsPartyVenue.Presentation` | Minimal API endpoints (`IEndpoint`), `ApiResults` | Application |
| `src/KidsPartyVenue.Infrastructure` | EF Core `KidsPartyVenueDbContext`, Dapper, caching, auth, external services; DI composition (`AddInfrastructure`) | Application, Presentation |
| `src/KidsPartyVenue.API` | Host: `Program.cs`, middleware, Serilog, health checks, dev-only auto-migrations | Infrastructure |
| `tests/KidsPartyVenue.UnitTests`, `tests/KidsPartyVenue.IntegrationTests` | xUnit; integration tests use Testcontainers (`postgis/postgis`) and need Docker running | — |

Detailed rules, at the repository root: [backend-architecture.md](../.claude/rules/backend-architecture.md), [backend-coding-style.md](../.claude/rules/backend-coding-style.md).

## Stack

- **Database**: PostgreSQL 18 + PostGIS 3.6 (`postgis/postgis:18-3.6`) via `Npgsql.EntityFrameworkCore.PostgreSQL`. One singleton `NpgsqlDataSource` is shared by Dapper (`IDbConnectionFactory`), EF Core and the health check. EF Core for writes, Dapper for reads. snake_case names (`UseSnakeCaseNamingConvention`).
- **Caching**: `HybridCache` (in-memory only, no Redis) behind `ICacheService` (`GetOrCreateAsync` / `SetAsync` / `RemoveAsync`, plus tags and `RemoveByTagAsync` for invalidating groups of entries). The default expiration comes from `Caching:DefaultExpirationInMinutes`.
- **Logging**: Serilog, configured from the `Serilog` section in appsettings, writing to the console.
- **IDs**: `Guid.CreateVersion7()` stored as `uuid`.
- **Ongoing work**: see [docs/implementation-plan.md](docs/implementation-plan.md). All work happens directly on `main`; don't create branches.

## Configuration

- `ConnectionStrings:Database` is the only connection string.
  - **On the host** (`dotnet run`, VS "http"/"https" profiles): `Host=localhost;Port=5433` (compose maps 5433 to 5432 in the container).
  - **Inside compose**: `docker-compose.yml` overrides it with `ConnectionStrings__Database` pointing at `Host=kidspartyvenue.database;Port=5432`. Environment variables win over appsettings.
- Database data lives in a bind mount at `.containers/db` (gitignored and dockerignored). Delete that folder to reset the dev database.
- `Email` holds the SMTP server and the sender. Development sends to Mailpit; elsewhere the API doesn't start until `Email__Host` and `Email__FromAddress` are set (and `Email__Password` with `Email__UserName`). `Email__SupportAddress` (replies and the footer) and `Site__BaseUrl` (the public site, for links in emails) are required too.
- `Media` says where uploaded photos are kept (`Media__Storage`: `Local` or `R2`, no default) and their public address (`Media__BaseUrl`). `R2`, for servers, needs every setting under `Media__R2__`, and the Cloudflare CDN serves the files. `Local`, for development, needs a folder (`Media__LocalPath`, a relative path starts at the API's content root), and the API serves the files at `/media`; they live in `.containers/media`, shared by the host and compose; delete that folder together with the database.
- `Anthropic` holds the API key and the model that turns a parent's own words into search filters. Without `Anthropic__ApiKey` (`ANTHROPIC_API_KEY` in `.env`) the API starts with a warning, and only that endpoint answers 503. The prices per million tokens are for the cost in the log; change them together with the model.
- Secrets go in `.env` (gitignored; `.env.example` is committed) or user secrets. Never commit them to appsettings.

## Commands

```powershell
Copy-Item .env.example .env                              # first time only; compose reads .env
dotnet build KidsPartyVenue.slnx
dotnet test KidsPartyVenue.slnx                          # once test projects exist
docker compose up -d kidspartyvenue.database kidspartyvenue.seq kidspartyvenue.mailpit   # db + Seq + Mailpit, then run the API on the host
dotnet run --project src/KidsPartyVenue.API              # uses localhost:5433, logs to localhost:5341
docker compose up -d --build                             # db (PostGIS) + api + seq + mailpit + pgAdmin
docker compose logs -f kidspartyvenue.api
```

- Seq (logs): http://localhost:8090. Mailpit (dev SMTP inbox, SMTP on port 1025): http://localhost:8025. pgAdmin: http://localhost:5050, server host `kidspartyvenue.database`, port 5432.
- The Seq sink must stay the **second** `Serilog:WriteTo` entry (index 1) in `appsettings.json`: compose overrides its URL with `Serilog__WriteTo__1__Args__serverUrl`, so reordering would silently configure the wrong sink.

- Health: `GET /health`. In Development, Scalar UI is at `/scalar` and migrations run on startup.
- Outbox: a domain event that failed for good stays in `outbox_messages` with its `last_error` and is logged as an error. Once the cause is fixed, put it back in the queue:

  ```sql
  UPDATE outbox_messages
  SET failed_at_utc = NULL, attempts = 0, next_attempt_at_utc = NULL
  WHERE id = '<message id>' AND failed_at_utc IS NOT NULL;
  ```

  Handlers that already succeeded for it are recorded in `handled_outbox_messages` and are skipped. To run one again, delete its row there first.

- Migrations: use the `backend-db-migration` skill. Never hand-edit files in `Database/Migrations` (a hook blocks this).
- New plan step: use the `backend-write-spec` skill first and don't write code until the spec in `docs/specs/` is approved.
- New use case: use the `backend-add-vertical-slice` skill. Before committing, run the `backend-arch-reviewer` agent.
