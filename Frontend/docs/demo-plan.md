# Demo app: plan

A fully clickable Slavljenik.rs with mocked data, used to show the idea to party-venue owners. It
lives on the local branch `demo` and is never pushed or merged into `main`.

The source is `docs/UI Design.html` (222 screens in 26 groups). Everything except group g25
(languages) is in scope. The app is in Serbian (Latin script) only.

## Principles

- **One app, three roles.** Parent (public site), owner (panel) and admin, all in the same app. A
  small **demo switcher** (floating button, bottom left) jumps between roles and key screens and
  holds "Resetuj demo".
- **One shared mock store.** A signal-based `DemoStore` holds all the data in memory and saves it to
  `localStorage`, so the roles see each other's actions. The pitch moment: a parent sends an
  inquiry → it appears on the owner's dashboard → the owner accepts it → the parent's tracking page
  says "Čeka se kapara". The second one: the owner turns a free Saturday slot into a last-minute
  offer → it appears on the home page and in search → a parent sends an inquiry at the offer price
  → the owner sees that price on the inquiry.
- **Feature code never touches the store directly.** Each area has an API service
  (`SearchApi`, `InquiriesApi`, `CalendarApi`, …) whose implementation reads and writes the store
  with a short delay (300–600 ms), so the skeleton loaders in the design are visible.
- **Dates are relative to today.** The seed builds every date from the current day (e.g. "next
  Saturday", "in 12 days"), so the demo never looks stale.
- **Fake SMS.** The OTP step shows a "Demo kod: 123456" hint, and any 6 digits work except `000000`,
  which shows the wrong-code state.
- **Faithful to the design.** Tokens and spacing come from `tokens.css` and the design. Each screen
  is built for phone, tablet and desktop wherever the design shows it, and checked side by side
  against the design at 390, 834 and 1440 px.
- **Reuse what exists.** Button, badge, icon, logo, empty state, provider card, `format.ts` and the
  inquiry status meta stay as they are. Missing g0 components are added under `shared/ui`.
- **No SSR.** It's a client-only build (`outputMode: static`), easy to host as plain files later.
- **Map:** Leaflet with OpenStreetMap tiles, which is fine for demo traffic.
- **Photos:** free Unsplash photos under `public/demo/photos/` (sources in `CREDITS.txt`), matched
  to the seed's photo labels in `demo/seed/photos.ts`. Photos without a match keep the design's
  colored placeholder.

## Seed data (Novi Sad, plus Beograd and Niš for the multi-city screens)

- Neighborhoods (kvartovi) as in the design: Liman, Grbavica, Detelinara, Novo naselje, Centar, …
- About 15 birthday venues (rođendaonice) with packages, extras, rules, deposit terms, capacity,
  amenities, a weekly schedule and coordinates. "Igraonica Balončić" and "Lunapark Liman" match the
  design.
- A few caterers, cake shops and entertainers (ketering, torte, animatori) for Plan proslave, the
  assistant and the catering results.
- The owner "Marija", who has two venues, with inquiries in every status, deposits, change
  requests, the next 8 weeks of bookings, invoices, statistics and suggestions.
- The parent "Jelena": tracking links and Moje proslave with past and upcoming parties.
- Admin data: providers under review, invitations, potential providers, payments, promo codes,
  reviews, catalogs (šifarnici) and cities.
- Offers: Marija has a last-minute offer on a Sunday slot of Lunapark Liman (Saturday keeps at
  least two free slots for the pitch), "Radnim danima posle podne −15%" on weekday afternoons,
  "Ceo prostor −3.000 din + baloni gratis" on Lunapark Detelinara, and an ended "Jesenji popust"
  that a booked party still carries. Kuća čuda, Igraonica Čarolija and Igraonica Hopsasa have
  offers too, so search and the home strip have results.

## Phases

Each phase is reviewed and committed in small chunks (one design group ≈ one to three commits).
Phases 1–2 are the core of the pitch, so they come first and get the most polish.

| # | Phase | Design groups | Done when |
|---|---|---|---|
| 0 | **Foundation**: static build, routes and layout shells (public header/footer, panel sidebar + bottom bar, admin sidebar), `DemoStore` + seed + API services, demo switcher, the missing g0 components (fields, phone, OTP, stepper, toggle, checkbox, radio cards, select, date picker, slot chips, filter chips, search, progress, steps, toast with undo, banner, sheet/side panel/modal, success screen, skeleton, price, rating, gallery, map marker), styleguide extended | g0 | Every component in the styleguide matches the design; empty pages per role reachable from the switcher |
| 1 | **Parent core**: home (1 city and multi-city), city picker, city page, city not open, search results (list, map, filters, states), venue profile, 3-step inquiry with all states, inquiry sent, tracking in all 9 states + cancel, Moje proslave + no valid link | g1, g22, g2, g3, g4, g5 | A parent can find Balončić for a Saturday, send an inquiry and open its tracking page |
| 2 | **Owner core**: claim profile from invitation, password, sign-in, expired link; dashboard (normal, all done, subscription ending, venue picker, Više); inquiries list + detail with accept/decline/deposit received; daily calendar (day, week, month, block/close a slot or period, schedule change warning, cake shop variant); first calendar setup (all 3 steps) | g6, g7, g8, g10, g9 | The parent's inquiry appears on the dashboard; accepting it updates the parent's tracking page; the calendar shows it as booked |
| 3 | **Owner profile and money**: registration wizard (8 steps), under review, returned for changes, settings; subscription (plans, invoices); card payment flow; statistics; calendar widget for the owner's site; Predlozi; "for providers" landing page, sign-up from any city, panel and profile while the city isn't open | g11, g12, g20 (owner part), g17, g21, g23 | An owner can walk through sign-up → wizard → under review, and see stats, the widget and their subscription |
| 4 | **Parent extras**: compare, reviews (form, thanks, on profile), SEO neighborhood page, Plan proslave (add, send all, tracking), guest-count change (parent and owner sides), planning assistant (canned answers), digital invitations + RSVP + guest list, parent account and reminders | g16, g14, g15, g18, g19, g20 (parent part) | Every phase-2/3 idea in the design can be clicked through |
| 5 | **Admin**: overview, review queue with highlighted changes, providers, invitations, change history, actions, new provider → invitation, potential providers, subscriptions and payments, reviews, catalogs, cities (open/close with warnings), phone views | g13, g24 | Admin approves Marija's submitted profile and it shows on the public site |
| 6 | **Polish and handover**: responsive pass on every screen, real-looking photos, favicon/title, a short demo script (which screens to show in what order), optional static hosting (Cloudflare Pages / Netlify) | — | Builds clean, lint passes, the demo script works start to finish on a phone and a laptop |
| 7 | **Provider offers** (no design screens; built in the design's visual language, mirrors backend step P2.15): `OffersApi` + seed; last-minute offers from the calendar, a dashboard card for free slots, a "Ponude" page in the profile; offer badges and prices on result cards, slots, the profile, the inquiry and tracking; a "Samo ponude" search filter; a last-minute strip on the home page; an admin list with removal | — | The owner turns a free Saturday slot into a last-minute offer, a parent finds it on the home page and sends an inquiry at the offer price, and the owner sees that price |

### Offer rules (phase 7)

- Pro plans only (the trial counts). On the free plan the owner sees offers locked, with a link to
  the subscription page, and parents don't see that venue's offers.
- **Last minute**: chosen open slots in the next 7 days. A slot drops out when it starts or is no
  longer open (held or booked); the offer ends when no slot is left.
- **Special**: one package, or chosen weekdays and times, within a date range. At most 3 running or
  upcoming per venue.
- The benefit is a percentage off the package or a fixed amount off the total; special offers can
  also give a free extra. One offer per quote: whichever saves the parent the most.
- An inquiry keeps the price and offer it was sent with (`Inquiry.offer`). Changing or ending the
  offer later never changes it.
- Offer prices are rounded to 10 din.

The walkthrough for a meeting is in [demo-script.md](demo-script.md).

Out of scope: g25 (language switcher, English and Russian), a real backend, real SMS or payments,
SEO/SSR.

## Workflow per chunk

1. Read the design group's frames in `docs/UI Design.html`.
2. Build components, pages and the store/API pieces they need.
3. `npm run lint`, `npm run build`, then compare in the browser at 390/834/1440 px against the
   design.
4. Show the diff for review → commit on `demo` (local only).
