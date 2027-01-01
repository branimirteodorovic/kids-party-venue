# Implementation plan

The roadmap for the KidsPartyVenue backend, organized into milestones and small, independently shippable steps. The frontend (Angular SSR for the public site, SPA panels for providers and admins) is planned separately.

## Key decisions

| Topic | Decision | Notes |
|---|---|---|
| Database | PostgreSQL 18 + PostGIS 3.6 | `geography(Point, 4326)` with a GiST index; distances in meters. Domain keeps a plain `GeoCoordinate` value object, mapped to `Point` in Infrastructure. |
| Background jobs | Hangfire with PostgreSQL storage | Its own `hangfire` schema; jobs live in Infrastructure and call Application handlers. |
| Side effects | Transactional outbox | Domain events and outbox rows are saved in one transaction; a job dispatches them with retries to idempotent consumers. |
| Files | `IFileStorage` | Local disk in development, Cloudflare R2 (S3 API) on staging and production. |
| Auth | ASP.NET Core Identity + JWT access tokens + rotating refresh tokens | Permissions resolved per request from roles; provider access checked by membership. Google and Facebook sign-in come after the MVP (P2.9). |
| Hosting | One VPS per environment: Docker Compose + Caddy | Images in GHCR, deployed over SSH. Migrations run as a separate step (EF Core migration bundle). |
| Money and time | `decimal` in RSD; UTC `timestamptz` in the database | Local dates and times in `Europe/Belgrade` for party dates and the weekly schedule. |
| API contracts | Paging, ProblemDetails, stable DTOs | Times are returned both as UTC instants and as local date and time. |
| Analytics | Anonymous search and engagement events, aggregated without provider IDs | No names, phone numbers or IP addresses. Other providers' data is never used for a provider's suggestions, and suggestions never include prices. |
| Market | Serbia, city by city; venues first | Every city and municipality is seeded, and all are hidden. The admin opens a category in a city once enough providers there are published. Venues come first; catering and cakes follow after the MVP (P2.11). |
| Public visibility | Published, and the provider's category is open in its city | One shared SQL condition used by every public query. Closing a city again hides it and its profiles from parents; existing inquiries and bookings carry on. |
| Booking | An inquiry holds its slot from the moment it's sent | One live inquiry per slot. The provider answers within 24 hours, or the inquiry expires and the slot opens again. A parent who cancels never gets the deposit back; a provider who cancels refunds it. There is no free-cancellation period: the venue sets a deadline for the final number of children instead. |
| Plans | Free forever, Pro paid against invoices | Free: the profile, inquiries, the calendar and free slots in search. Pro (the trial included): offers, the website calendar, statistics and better ranking; suggestions need a paid plan. Paid by bank transfer or IPS QR; no card payments and no automatic charges. An unpaid Pro falls back to Free, and the profile stays public. |
| Languages | Serbian (Latin, default), English and Russian | The frontend translates the interface. The API returns lookup names (cities, districts, amenities) in the request language (`Accept-Language`) and sends each notification in its recipient's language. Texts written by providers are shown as written; invoices are Serbian only. |
| Extensibility | Get keys and cardinalities right now; add category code only when the category comes | Later categories (catering, cakes, outdoor venues, equipment rental) should need only additive migrations: a new enum value (stored as a string), nullable columns or new tables. A provider has exactly one category; an owner with several runs several profiles through membership (1.10). Category-specific facts live in typed details per category (like `VenueDetails`), never in generic attributes or JSON. Offerings (1.15) hold only category-neutral fields, and pricing models are a string enum so new ones (per day, per unit) are additive. Slots (4.3) belong to a bookable resource, with one created per venue, so a provider with several identical items can be booked in parallel later. A slot has a start and an end, so full-day bookings fit. Inquiries (5.3) hold lines (offering with its variant and option, extras, quantity, price snapshot) rather than a single offering. |
| AI features | Anthropic API behind Application interfaces | Model output is untrusted input: structured, validated like a request, and mapped to lookup data on the server. The model never gets database access or provider data, every AI feature falls back to the non-AI path, and prompt or model changes are checked against an eval set first. |

## Delivery conventions

- Trunk-based: work happens directly on `main`, in small, focused commits.
- Each change comes with tests: unit tests for domain logic, integration tests (Testcontainers, `postgis/postgis`) for SQL, constraints and handlers.
- CI runs on every push to `main`. Once staging exists (8.0), a push to `main` also deploys there.
- Servers are added only when they're needed: development and tests run locally until the release milestone.
- Schema changes go through EF Core migrations. Each vertical slice follows `.claude/rules/backend-architecture.md` (at the repository root).
- Each step gets a one-page spec in [docs/specs](specs/README.md) before it's built. This plan stays a roadmap; the detail lives in the specs, written just in time so they match the code.

## Working with an AI coding agent

Most backend code is written by an AI coding agent (Claude Code). The owner sets the direction, approves each spec and reviews every change.

- **Standing context**, written once and kept up to date: the root and backend `CLAUDE.md`, the backend architecture and coding-style rules in `.claude/rules/`, and skills for repeated tasks (`backend-write-spec`, `backend-add-vertical-slice`, `backend-db-migration`).
- **Per step**: the agent drafts the spec from this plan and the current code, with its decisions and open questions. The owner edits and approves it, and only then is code written. Anything that changes during the build goes back into the spec.
- **Checks**: tests and CI on every push, the `backend-arch-reviewer` agent before every commit, a hook that blocks hand edits to migrations, and the owner's review of every diff.

---

## Milestone 0 — Foundation

### 0.0 GitHub repository
- Publish the repository with `main` as the default branch.

### 0.1 Unit test project
- `tests/KidsPartyVenue.UnitTests` (xUnit, AwesomeAssertions, Bogus, NSubstitute).

### 0.2 Integration test infrastructure
- `tests/KidsPartyVenue.IntegrationTests` with a `WebApplicationFactory` and a shared `postgis/postgis:18-3.6` Testcontainer.
- Migrations are applied once, and Respawn resets data between tests.

### 0.3 Local development environment
- Add Seq (structured logs) and Mailpit (dev SMTP) to Docker Compose, and pgAdmin behind a `tools` profile.
- Add the Serilog Seq sink.
- Move secrets to `.env` and commit an `.env.example`.

### 0.4 CI pipeline
- A GitHub Actions workflow that restores, builds, runs all tests including the Testcontainers tests, and builds the Docker image, on every push to `main`.

### 0.5 Background jobs
- Hangfire with PostgreSQL storage (`hangfire` schema), with an explicit registration of recurring jobs in Belgrade time.
- The dashboard at `/jobs`: open in Development; on servers it sits behind Caddy basic auth.
- A heartbeat job as the first recurring job.

### 0.6 Identity, JWT and refresh tokens
- **0.6a** ASP.NET Core Identity with `Guid` keys in an `identity` schema, seeding the roles `Parent`, `ProviderMember` and `Admin`.
- **0.6b** Register and login; short-lived HS256 JWT access tokens.
- **0.6c** Refresh tokens: stored hashed, rotated on every use, with reuse detection that revokes the whole token family. They're delivered in an HttpOnly cookie.
- **0.6d** `IPermissionService` (role → permissions, read per request; cached from 1.10), `IUserContext` and `GET /users/me`.
- **0.6e** Rate limiting on the auth endpoints.

### 0.7 Social sign-in
- Moved after the MVP; see P2.9.

### 0.8 Staging deployment
- Moved to 8.0, so no server runs before one is needed.

### 0.9 Languages
- Supported languages `sr` (default), `en` and `ru`, read from `Accept-Language` by the request localization middleware. Anything else falls back to `sr`.
- `ILanguageContext` gives handlers and queries the current language.
- A `LocalizedText` value object for lookup data: Serbian is required, English and Russian fall back to Serbian when missing.
- A `UserProfile` domain entity next to the Identity user, holding the full name (moved from Identity) and the `PreferredLanguage`, set at registration or claim and changeable later. It decides the language of the user's notifications.

---

## Milestone 1 — Providers and offerings

Steps with a letter after a finished step (1.5b, 1.6b, 1.7b, 1.9b, 1.13b, 1.14c) revise it for later product decisions. They come next, before 1.15.

### 1.1 Cache tags
- Tag support in `ICacheService` (`RemoveByTagAsync`), backed by HybridCache tags.

### 1.2 Lookup data
- `City`: every city and municipality in Serbia, seeded from the official register, with a slug, names in three languages (Russian transliterated from the official Cyrillic name and reviewed before a city opens), the locative form used in phrases such as "u Novom Sadu", and a center point. All cities start hidden. Locative forms are seeded for Novi Sad only; the admin fills in the others when opening a city (7.7).
- `District` belongs to a city. The Novi Sad districts and nearby places are seeded; other cities get theirs when they open, and a city may have none.
- `Amenity` with names in three languages, with seed data.
- `ProviderCategory` enum, and `CityCategory`: which categories are open in which city. Nothing is open at first; the development seed opens venues in Novi Sad.
- `GET /catalogs` (the open cities with their open categories and districts, plus amenities) and `GET /cities` (all cities, for registration and the profile editor), with names in the request language.

### 1.3 Provider entity
- `Provider` with slug, name, category, description, address, city, district, location, status, claimed flag and activity timestamps. The district is required only in cities that have districts.
- Repository, EF configuration (geography column + GiST index, unique slug) and migration.

### 1.4 Slug generation
- Serbian Latin transliteration (Cyrillic names included) and uniqueness.
- Words used by the public URL structure (`kvart`) are never generated as a slug.

### 1.5 BookingPolicy
- A value object with deposit type and value, deposit due days and free cancellation days.
- **1.5b** The final number of children instead of free cancellation: a parent who cancels never gets the deposit back, so `FreeCancellationDays` goes. In its place, the number of days before the party until which the parent can change the number of children (5.10).

### 1.6 VenueDetails
- Capacities, age range, outside catering and cake rules, included food, own animator or photographer, smoking area.
- `ServiceDetails` for catering and cakes moved after the MVP; see P2.11.
- **1.6b** The questions parents ask before booking, as fields the owner fills in once: their own cake (no, free, or for a serving fee in RSD), their own food and drinks for the adults (no, free, or for a fee), a private party or one that may share the slot with another, allergies (text), card payment at the venue, what happens when more children come than booked (text), their own animator or a mascot (no, free, or for a fee), and a few questions and answers of the owner's own. They replace `OutsideCatering`, `OutsideCake`, `FoodService`, `HasOwnAnimator`, `HasOwnPhotographer` and `HasSmokingArea`; included food, an animator in the price and the smoking rules become amenities (1.7b). Capacities and the age range stay.

### 1.7 Provider amenities
- The many-to-many relation between providers and amenities.
- **1.7b** New amenities: non-smoking, a separate smoking area, a separate room for parents, a nursing room, food included and an animator in the price. Each amenity gets a flag that shows it as a search filter (outdoor area, parking, air conditioning, the two smoking rules, the room for parents, the baby changing table and the nursing room).

### 1.8 Admin: create provider
- `POST /admin/providers` creates an unclaimed Draft profile in any city. Until P2.11, only the `Venue` category is accepted.

### 1.9 Update provider
- Commands and endpoints for basic info, details, booking policy and amenities.
- **1.9b** More profile facts: a contact phone (also offered as a Viber link), an area label ("Liman 2"), a few highlights (icon, title and note, such as "Dvorište · ograđeno, 120 m²"), transit and parking notes, and a link to a 360° tour (https only).

### 1.10 Provider membership
- `ProviderMember` inside the `Provider` aggregate, with last-owner protection. Owners only for the MVP; staff come in P2.16.
- A resource-based authorization policy (`ProviderMember`) for routes under `providers/{providerId}/...`, with cached memberships.
- Role permissions are cached too, with memberships under the tag `user:{id}`.

### 1.11 Public provider page
- `GET /providers/{slug}`: Dapper, cached with the tag `provider:{id}`.
- Only publicly visible providers are returned: `Published`, with their category open in their city. The condition lives in one shared SQL fragment that every public query uses.
- The response includes the city and category, so the frontend can redirect to the canonical URL.

### 1.12 Self-registration
- A logged-in user creates a Draft provider and becomes its Owner.
- Any city can be chosen. A venue in a city that isn't open yet can still be reviewed and published; parents see it once its city opens. Until P2.11, only venues can register.

### 1.13 Review workflow
- `Draft → PendingReview → Published | ChangesRequested`, with review notes, plus suspend and unsuspend.
- **1.13b** Hide and block, each with a reason the owner sees: hiding takes a published profile off the public site (suspend), and blocking also declines its unanswered inquiries with a note to the parents. Both are undone with one action.

### 1.14 Audit log and moderation
- **1.14a** Audit log: a SaveChanges interceptor writes entity diffs as `jsonb`, with who made each change.
- **1.14b** Name moderation: an owner's name change on a published profile goes live and sets a moderation flag; the admin approves the changes, which clears it. Replaced by 1.14c.
- **1.14c** Review before changes go live, replacing the go-live-then-flag rule of 1.14b: on a published profile, changes to the name, the description and the photos (3.3) wait for the admin, and the public page keeps the approved version until then. The admin sees them highlighted (texts word by word, new photos marked) and approves them or returns them with a comment.

### 1.15 Offerings
- The pricing models (per child and flat for venues; per person, kg, piece and hour come with their categories), minimum quantity, duration and included items.
- A separate weekend price (Saturday and Sunday), an included quantity with a price for each one more ("up to 15 children, each one more +800 din"), and a discount from a quantity on ("−10% from 30 children").
- Variants with a surcharge that may be negative ("with drinks for the adults, +5.000 din"), and options the parent picks one of (an activity).
- Adults are never priced: venue packages are for the children, and adults order on the spot.

### 1.16 Extras
- Paid add-ons with an optional note ("2 kg", "1 hour"), one list per provider that a parent can tick next to any offering. The booking policy stays per provider.

---

## Milestone 2 — Domain events, outbox and email

### 2.1 Domain events
- Domain events raised on entities.

### 2.2 Outbox
- An outbox table, filled by a SaveChanges interceptor in the same transaction.

### 2.3 Outbox processor
- A recurring job with `FOR NO KEY UPDATE SKIP LOCKED`, retries and error recording.
- A message that can't be read (an unknown type or invalid content) is recorded as failed, never as processed.
- A daily job deletes messages processed more than 30 days ago and keeps failed ones.

### 2.4 Idempotent consumers
- Records of the handled `(message, handler)` pairs.

### 2.5 Notifications
- `INotificationChannel`, an email channel (MailKit) and a notification log.
- Each notification is rendered in its recipient's language.
- The first email: a profile was approved, in plain text. The others come with 2.6.

### 2.6 Email templates
- One HTML layout with a plain-text version, and templates in Serbian (Latin), English and Russian for review results and a profile being hidden, blocked or restored.
- Every email about a profile links to the provider panel, and every email names a support address, which also receives the replies.
- **2.6b** Email confirmation: a link sent after registration, which can be sent again. A profile can be submitted for review only once one of its owners has a confirmed email; unclaimed profiles have no owner and aren't affected.
- **2.6c** Password reset: `POST /auth/forgot-password` emails a link and answers the same whether or not the account exists; `POST /auth/reset-password` sets the new password and ends every session of the user. Uses the tokens and the layout of 2.6 and 2.6b.

### 2.7 Provider invitations
- Hashed invitation tokens valid for 7 days, sent through the outbox, with revoke and resend.
- The invitation email uses the layout from 2.6. Its language is chosen when the admin sends it; after the claim, the owner's preferred language applies.
- Opening the link is recorded, so the admin sees which invitations were never opened. Until the SMS and Viber channels exist (P2.5), the admin can create an invitation without an email address, copy its link and send it by hand.

### 2.8 Claim
- `POST /claim/register` creates an account from an invitation link, and `POST /claim` uses the account of the logged-in user. Both add the user as Owner and mark the provider claimed.
- An emailed invitation confirms the owner's address; with a link sent by hand, the owner gets the confirmation email (2.6b).
- The claim page shows the profile's main facts before the claim.

---

## Milestone 3 — Media and search

### 3.1 File storage
- `IFileStorage` with a local implementation, immutable keys and `Cache-Control: immutable` serving.
- The API image creates a media folder writable by its non-root user.

### 3.2 Image pipeline
- Uploads up to 10 MB, with JPEG, PNG, WebP or HEIC detected from the content.
- Auto-orient, strip EXIF, and produce WebP variants at 400, 800 and 1600 px. The original isn't kept.

### 3.3 Provider media
- Upload, delete, reorder and captions; on a published profile, new photos wait for the admin with the name and description (1.14c), and a removed photo disappears at once. At least 3 photos before review; storage keys `providers/{providerId}/{mediaId}/{size}.webp`.

### 3.4 R2 storage
- An S3-compatible implementation for Cloudflare R2, served from a custom media domain through the Cloudflare CDN.
- Deleting a photo also clears it from the CDN.
- Used only on servers: the code comes now, and the Cloudflare setup and the check against the real R2 with staging (8.0).

### 3.5 Search with filters
- Dapper search within one city, by category, districts (venues within 2.5 km of a chosen district's center are included too and marked as nearby), number of children (parents pick a range: up to 15, 16–25, 26–35, 36+), adults (optional), age groups (up to 3, 4–6, 7–10, 11+), price per child from and to, total budget, amenities, and the answers "own cake" and "own food and drinks" (1.6b), with paging.
- Sorting: recommended, price, and rating once reviews exist (P2.4).
- Only publicly visible providers are searched (1.11). District names come back in the request language.
- Each result has an estimated total for the number of children, from the weekday price of its cheapest fitting offering.

### 3.6 Full-text search
- A `text` parameter on the 3.5 search, over the name, area label and description: a generated `tsvector` column with a GIN index and `websearch_to_tsquery`. Diacritics and Cyrillic are normalized with PostgreSQL's built-in functions (`đ`, `dj` and `d` are equal), and Serbian word forms match.

### 3.7 Ranking, caching and search log
- **3.7a** Ranking by relevance, profile completeness and recent activity. The paid plan joins the score with 6.2 and the rating with P2.4. No sponsored results in the MVP; they come later (P2.18).
- **3.7b** Short-lived cached result pages, keyed by the request language too, and invalidated when a category opens or closes in a city.
- **3.7c** An anonymous search log, written by its own request after the results are shown: city, category, districts, guest counts, age groups, filters, interface language and result count, where 0 marks a search that found nothing. The requested date, part of day and days ahead join it with 4.9. The text of a search is never stored.
  - The browser logs a search once its results have stayed unchanged for 5 seconds, or when the parent opens a venue, not on every filter change or page.
  - A random search ID lets the browser update the entry when the parent refines the search; a search that found nothing is kept as it was. There is no session ID, so a parent's separate searches can't be connected.

### 3.8 Engagement events
- Anonymous events per provider: search impression (with position) and profile view. Slot clicks join them with 4.7, and inquiry events with 5.3.
- The browser sends them in batches, in their own request. An impression is at least half of a card on screen for 1 second, once per venue and search; a view is an opened profile, once per venue in a browser tab. Nothing is sent while a provider member or an admin is signed in.
- Bot traffic is filtered out at request time, here and in the search log (3.7c). Used for provider statistics (P2.7) and provider suggestions (P3.7).

### 3.9 Natural-language search
- A parent describes the party in their own words, for example "rođendan za 15 dece od 6 godina, Liman, do 20.000 din". `POST /providers/search/parse` turns the text into the filters of 3.5. It returns filters only, never providers: the frontend shows them as editable chips and then runs the normal search, so ranking and visibility rules stay in one place.
- **3.9a** Parsing: `IVenueQueryParser` in Application, an Anthropic implementation in Infrastructure (a small, fast model, set in configuration).
  - The text is limited to 300 characters; the city and category come from the page. The prompt gets the city's districts, the amenities and the request language, and nothing else: no provider data and no database access.
  - Structured output (a JSON schema), checked by the validator of 3.5. The model returns slugs, which are matched to lookup data on the server; anything unmatched is dropped. The response also lists the parts of the text that weren't understood, so the frontend can show them.
  - A short timeout. If the model fails, times out or returns invalid output, the endpoint returns an error, and the frontend keeps the filters already chosen and says the text wasn't understood. It doesn't search with the sentence, because full-text search (3.6) needs every word to match. Rate limits per IP, and results cached for a day by normalized text, city, category and language.
  - Model, tokens, latency, estimated cost and outcome are logged to Seq. The raw text is never logged or stored, because parents may type names or phone numbers.
- **3.9b** The search log (3.7c) records the searches that came from a parsed text, with the source `natural_language`.
- **3.9c** Evals: a hand-written set of 50 or more cases in Serbian (Latin and Cyrillic), English and Russian, each with the expected filters, including cases where the right answer is to leave a filter empty. A scorer reports accuracy per filter and per language, and the latency. Evals run against the real model on demand and before any prompt or model change, not on every push; the results are committed so changes can be compared. Handler tests use a fake parser and run in CI as usual.

---

## Milestone 4 — Availability

### 4.1 Weekly schedule
- An `AvailabilitySchedule` aggregate holding the weekly schedule and blocked periods.
- The schedule lists each weekday's slots as local start and end times; a weekday without slots is closed. A change applies from the day it's saved.
- Overlapping slots within a day are rejected.

### 4.2 SlotGenerator
- A pure domain service that turns the weekly schedule into UTC slot instants per local date, with correct DST handling.

### 4.3 Slots
- One row per bookable slot, with a start, an end and the statuses Open, Held (an inquiry waits for an answer or a deposit), Booked and Blocked. A Blocked slot is either booked outside the site, with a note such as the parent's name, or closed.
- Slots belong to a bookable resource of the provider; each venue gets one resource automatically, and the API doesn't expose resources until a category needs several (see Extensibility in Key decisions).
- A unique start per resource, a `btree_gist` exclusion constraint against overlaps per resource, and `xmin` optimistic concurrency.

### 4.4 Slot regeneration
- Idempotent regeneration on schedule changes and nightly for the next 9 months.
- Held, Booked and Blocked slots are never touched; mismatches are reported as conflicts.

### 4.5 Availability preview
- The calendar for an unsaved schedule, without persisting anything, with conflicts marked.

### 4.6 Initial fill, schedule editing and QuickBlock
- The first setup in one call: the weekly schedule, then what is already booked: every slot until a date except the chosen ones, a few chosen slots, or nothing.
- Replacing the schedule later, with the conflicts of 4.4.
- Booking a slot outside the site (with a note) or closing it, closing a whole day or a period (parties already booked stay), and unblocking.

### 4.7 Free slots
- A public query for a provider's open slots, in UTC and local time.
- The engagement event (3.8) for a slot click, with what P3.7 needs about the chosen slot: its weekday, part of day and start time.

### 4.8 Daily capacity
- Moved after the MVP with the service categories; see P2.11.

### 4.9 Search by date
- Search (3.5) for a date and part of day: venues with an open slot that day come first, with those slots; the others follow with their next free day within three weeks.
- With a date, the price estimate and filters use the weekend price on Saturday and Sunday.
- The search log (3.7c) gets the requested date, part of day and days ahead.
- Parsing (3.9) gets the date and part of day too: today's date in Belgrade joins the prompt (to resolve "subota" or "next Saturday") and the cache key, and the evals get cases for them.
- A single date is in the MVP, because parents search for their party's date; several days stay in P2.1.

---

## Milestone 5 — Inquiries and bookings

### 5.1 Phone verification and anti-abuse
- SMS one-time codes (HMAC-hashed, with expiry and limited attempts) in the request language, and single-use verification tokens.
- Rate limits per IP and per phone number, a honeypot field, and an allow-list of country codes.

### 5.2 Price quote and booking terms
- Pure calculators for price (pricing models, minimum quantity, included quantity and the price of each one more, quantity discount, weekend price, variant and extras; adults are never priced) and booking terms: the deposit amount (never more than the total), the deposit due date (a number of days after acceptance, at 20:00, and never later than the day before the party) and the deadline for the final number of children. An inquiry accepted on the day before the party or later needs no deposit, and acceptance confirms the booking. The quoted price is an estimate; the final price is agreed at the party (5.6). Without variants and extras it equals the estimate in search (3.5), and a test compares the two.
- A public quote endpoint.

### 5.3 Create inquiry
- Anonymous inquiries for an open slot of a publicly visible provider, with a verified phone. Sending holds the slot: one live inquiry per slot, and a second one fails with a conflict. The provider has 24 hours to answer.
- Capacity and age checks, a policy snapshot, the quoted price as lines (offering with its variant and chosen option, extras, quantity and price snapshot), the approximate number of children, the child's name and age, the child's birthday if the parent gives it (never shown to the provider; for the reminder in P3.6), and the parent's language. Lead-time and daily-capacity checks come with the service categories (P2.11).
- The engagement event (3.8) for an inquiry started, and for an inquiry sent if the inquiries themselves don't already answer what it would.

### 5.4 Inquiry tracking
- Private tracking links for parents (hashed tokens), opening in the parent's language.
- An inquiry list and detail for providers, with seen tracking and the parent's language.
- "Moje proslave": every inquiry for a phone verified with a one-time code (5.1), kept in a session cookie.

### 5.5 Accept and decline
- Acceptance computes the terms and keeps the slot held until the deposit deadline, or books it when no deposit is due, in one transaction, protected against concurrent changes.
- Declining needs a message for the parent, and releases the slot or closes it.
- Blocking a provider (1.13b) declines its unanswered inquiries in the same transaction, with the block reason as the note to the parents; accepted inquiries and bookings carry on.

### 5.6 Booking payments
- Recording the deposit (cash or bank transfer), the final price the parent and the provider agree at the party, the balance, and the refund when the provider cancels a paid booking. The slot becomes Booked once the deposit is recorded.
- The provider can extend the deposit deadline. The parent can tell the provider the deposit was paid; this notifies the provider and changes no status.
- Parents pay the provider directly (cash, bank transfer, or card at the venue); no money passes through the platform. The provider records each payment. An NBS IPS QR for the deposit (reusing 6.4, with the provider's bank account and the inquiry number as the reference) is optional.

### 5.7 Cancellation, expiry and completion
- A parent who cancels leaves a paid deposit with the provider (`CancelledForfeited`); before any payment, the inquiry is archived. A provider who cancels refunds a paid deposit (`CancelledRefunded`).
- Jobs that expire inquiries left unanswered for 24 hours and holds whose deposit wasn't recorded by the deadline (`Expired`, with the reason), release their slots and tell the parent, and that complete past bookings.

### 5.8 Inquiry notifications and reminders
- Notifications on every status change, plus reminders before the answer deadline, the deposit deadline, the deadline for the final number of children and the party, each in its recipient's language.

### 5.9 Inquiry messages
- A parent ↔ provider message thread on each inquiry.

### 5.10 Guest-count changes
- Until the deadline for the final number (1.5b), the parent asks for a different number of children, with the new price computed as in 5.2.
- The provider accepts, declines with a reason, or proposes something else. A change that keeps the price only notifies the provider.

---

## Milestone 6 — Billing

### 6.1 Plans and subscriptions
- Plans with features: Free, with no end, and Pro monthly and yearly. A new provider starts on a Pro trial when its profile is first published or when its owner claims it, whichever is later, so drafts, profiles waiting for review and unclaimed profiles don't use it up. One trial per provider.
- The subscription lifecycle `Trial → Active → PastDue → Expired` with a 7-day grace period. An expired subscription leaves the provider on Free, and the profile stays public. Cancellation means no renewal.
- Promo codes, and at most one current subscription per provider.

### 6.2 Feature access
- `IFeatureAccess`, cached and invalidated on subscription changes, and added to the search ranking score (3.7a).
- Free: the profile, inquiries, the calendar and free slots in search. Pro, the trial included: offers (P2.15), the website calendar (P2.6), statistics (P2.7) and better ranking (3.7). Suggestions (P3.7) need a paid plan; the trial doesn't include them.

### 6.3 Invoices
- Configurable issuer settings, an issuer snapshot on each invoice, and gap-free yearly invoice numbering.

### 6.4 IPS QR
- An NBS IPS QR payload and image.

### 6.5 Invoice PDF
- PDF invoices generated with QuestPDF, in Serbian.

### 6.6 Manual payments
- An admin records a payment, the invoice is marked paid and the subscription is extended.
- Choosing a plan in the panel issues its invoice, and Pro starts when the payment is recorded. Invoices are paid by bank transfer or IPS QR only.

### 6.7 Renewal invoices
- A daily job that issues the invoice 7 days before the period ends.

### 6.8 Subscription expiry
- A daily job that moves subscriptions to past due and then expired, with notifications.

---

## Milestone 7 — Admin API

- **7.1** Review queue, with the changes waiting on published profiles highlighted (1.14c).
- **7.2** Provider list with filters.
- **7.3** Invitations overview: sent, opened, claimed and expired.
- **7.4** Subscriptions, invoices and payments.
- **7.5** Audit history, with restoring a package's earlier price and contents.
- **7.6** Lookup data management (districts per city with their center points, amenities with their search-filter flag and switching one off for new profiles, plans, promo codes), with names in three languages.
- **7.7** City launches: every city with its providers per category and status; opening or closing a category in a city (opening needs the city's locative names); published providers there are notified when their category opens.
- **7.8** Prospects: the admin's own list of places to bring in (name, category, contact, district, status, note and next step), with a profile created from an entry (1.8). Providers never see it.
- **7.9** Dashboard: what waits for the admin (reviews, overdue invoices, unclaimed invitations, outbox messages that failed for good) and the searches that found nothing, from the search log (3.7).

---

## Milestone 8 — Phase 1 release

### 8.0 Staging deployment
- Set up before production, or earlier once someone else needs a running environment.
- A hardened VPS with Docker Compose: API, PostGIS, Seq and Caddy (automatic HTTPS).
- The CI publishes the API and migrator images to GHCR, then deploys over SSH and runs migrations as a separate step.
- Forwarded headers, persisted Data Protection keys, and the Cloudflare setup for R2 media storage, with a bucket in the EU (checklist in the [3.4 spec](specs/3.4-r2-storage.md)).
- The site's domain, an email provider with its domain records, and a mailbox for the support address (2.6).

### 8.1 Data retention
- Anonymize parent contact data on old inquiries.
- Delete notification log rows (2.5) after 12 months.
- Delete the email addresses on invitations (2.7) after 12 months, when the profile was never claimed.
- Delete individual search and engagement events after 18 months; only aggregates are kept.

### 8.2 Production environment
- A separate production server.
- Manual deployments of image tags already verified on staging.
- Nightly `pg_dump` to R2 with retention, and a documented restore procedure.
- Uptime, error, disk and backup-heartbeat alerts.

### 8.3 Pre-release review
- A security review, and rate limits on every anonymous endpoint.
- Email and SMS templates checked in all three languages.

---

## Phase 2

Phase 1 (Milestones 0–8) is the MVP. Everything below comes after it.

| Step | Content |
|---|---|
| P2.1 | Search across several days (a date range); a single date is in the MVP (4.9) |
| P2.2 | Party request: one parent request creates inquiries to several providers in one transaction (after P2.11) |
| P2.4 | Verified reviews through a one-time link after a completed booking, admin moderation, public provider replies, aggregate rating, which joins the search ranking score (3.7a). The rating shown is the average of the last 12 months, or of all time when that period has fewer than 5 reviews; the all-time average is shown next to it when it differs. The provider's Google Maps rating, refreshed daily, is shown apart from our own reviews |
| P2.5 | SMS and Viber Business notification channels, also for invitations (2.7), and a button on the expired invitation page that sends the owner a new link |
| P2.6 | Embeddable provider calendar with the free slots, for the provider's own website or Instagram (Pro) |
| P2.7 | Provider statistics by month: profile views, inquiries, bookings and the share of inquiries that became bookings (Pro) |
| P2.8 | SEO data endpoints: city × category and district listings, and a sitemap with all three languages, for open city categories only |
| P2.9 | Social sign-in: Google (ID token) and Facebook (access token checked through the Graph API), with account linking, pre-account-takeover protection and Facebook's data deletion callback |
| P2.10 | Refresh token cleanup: a recurring Hangfire job that deletes refresh tokens that expired or were revoked more than a retention period ago (for example 30 days) |
| P2.11 | Service categories, catering and cakes: `ServiceDetails` (service-area districts, delivery, lead time, maximum orders per day), daily capacity (moved from 4.8), lead-time and daily-capacity checks on inquiries and acceptance, opened city by city like venues |
| P2.12 | City wishes: a parent can pick a city that isn't open yet; the anonymous count per city appears on the admin's launch screen (7.7) |
| P2.13 | Optional English and Russian versions of texts written by providers (description, package names, the answers to parents' questions), falling back to Serbian |
| P2.14 | MCP server, so AI assistants can search venues for parents: a Streamable HTTP endpoint `/mcp` in the API (official C# MCP SDK) with read-only tools over public data only: `list_cities` (1.2 catalogs), `search_venues` (the 3.5 filters), `get_venue` (1.11) and `get_free_slots` (4.7), each taking a language. Tools are thin adapters in Presentation that call the existing queries, so the visibility rule and caching apply unchanged. No tool sends an inquiry: results link to the venue page, where the parent sends it with a verified phone. Anonymous, with rate limits per IP; searches are logged with the source `mcp`. Tool names, descriptions and parameter docs are written for a model to read. Integration tests call the tools through an MCP client against the test host, and the README shows how to connect Claude Desktop or Claude Code. Can be pulled forward any time after 4.7. |
| P2.15 | Provider offers (Pro only, the trial included, through 6.2): an `Offer` with a scope, a benefit and a validity window, set by the provider. **Last-minute** offers cover chosen Open slots in the next 7 days (meant for the weekday slots that stay empty) and end when the slot starts or is no longer Open. **Special offers** cover an offering, or weekdays and local times within a date range. The benefit is a percentage or a fixed RSD amount off, or a free extra (1.16); one offer applies per quote, the best for the parent. The quote (5.2) applies it, the inquiry (5.3) snapshots it next to the policy snapshot, and acceptance (5.5) honours the snapshot, so later changes never affect a sent inquiry. Search (3.5) gets an offers-only filter and an offer flag on each result, the free-slot query (4.7) and the public profile (1.11) return active offers, and engagement events (3.8) record offer impressions and clicks. At most 3 running or upcoming special offers per venue; offer prices are rounded to 10 din; a percentage offer keeps its discount when the number of children changes (5.10). An admin can remove an offer with a reason the provider sees. A crossed-out reference price is shown only if it meets Serbian consumer-protection rules on price reductions, checked when the step is specced. Platform suggestions (P3.7) never propose discounts. Last-minute offers ship first; special offers and free extras can follow. |
| P2.16 | Staff members: a `Staff` role next to `Owner` (a new string-enum value, no table change), an owner-only policy for member management, inviting staff by email (reusing the 2.7 invitation tokens), listing members, changing a role and removing a member or leaving. Each employee gets their own login, so notifications, the audit log (1.14) and removing a former employee work per person. Until then a venue can share one account. |
| P2.17 | Party photos: after the party the provider shares photos with the parent on the tracking page (5.4). They are deleted 7 days after they're shared. |
| P2.18 | Sponsored results, once there are enough venues to rank: at most one per search, flagged `IsSponsored`, shown second, and only when it has a free slot for the search. How a venue becomes sponsored (a paid add-on or an admin setting with dates) is decided then |

## Phase 3

| Step | Content |
|---|---|
| P3.0 | Portion guidelines, and the animator, photographer and decoration categories, opened city by city |
| P3.1 | Deterministic planner: candidates per category, compatibility rules, quantities, budget-constrained top-3 combinations, alternatives |
| P3.2 | LLM-based party request parsing, extending the 3.9 parser and its eval set, and explanations over computed results only |
| P3.3 | Natural-language schedule parsing into the weekly schedule (4.1), always previewed and confirmed |
| P3.4 | Party invitations shared as a link: each invited child's family answers yes or no, and the parent sees a guest list. No guest counts, and no changes to the bookings |
| P3.6 | Parent accounts (Google or email sign-in) with the children's first names and birthdays, saved venues, and an email reminder two months before each birthday; the birthday given with an inquiry (5.3) can start one |
| P3.7 | Provider suggestions (paid plans only, not the trial): a weekly job aggregates anonymous searches and chosen slots by district, weekday, part of day and start time, with no provider ID in the aggregate. Rule classes compare demand with each provider's own schedule and profile (new slots, full days, start times, booking horizon, age range, guest count, unmarked amenities and rules, profile views). Suggestions are template text about high demand, never prices, and only appear above a minimum-data threshold. A provider only sees them, there is no accept or dismiss. A unique `(provider, type, subject key)` index ensures the same suggestion is never created twice. Outcomes are measured when the provider's schedule changes to match a suggestion. |

---

## Dependencies

```
0.0 ─┬─> 0.1 / 0.2 tests ──> 0.4 CI ──> 8.0 staging (+ R2 setup) ──> 8.2 production
     ├─> 0.3 local environment
     ├─> 0.5 background jobs ──> M2 outbox and email ──> 2.7 invitations
     └─> 0.6 identity ──> 1.8 admin create
                      └─> 1.10 membership ──> 1.12 self-registration, 2.8 claim
0.9 languages ──> 1.2 cities and lookups ──> 1.11 public visibility ──> 3.5 search
                                         └─> 7.7 city launches
M1 providers ──> M3 media and search
3.5 search, 3.6 full-text ──> 3.9 natural-language search ──> P3.2 request parsing, P3.3 schedule parsing
1.2 catalogs, 1.11 provider page, 3.5 search, 4.7 free slots ──> P2.14 MCP server
3.5 search, 4.7 free slots ──> 4.9 search by date
3.7 search log, 3.8 engagement events ──> P2.7 statistics, P3.7 provider suggestions
M1 providers ──> M4 availability ──> M5 inquiries ──> 5.8 notifications
6.1 subscriptions ─┬─> 6.2 feature access ──> 3.7 ranking with real plan data
                   └─> 6.6 / 6.8 billing jobs
P2.11 service categories ──> P2.2 party request, P3.1 planner
```
