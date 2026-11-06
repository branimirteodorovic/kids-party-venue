# Demo script

A walkthrough of about 15 minutes for a party-venue owner. It works the same on a phone and a
laptop. Everything is mocked and stays in the browser.

## Before you start

1. Run `npm start` and open http://localhost:4200, or open the hosted copy (see the end of this
   page).
2. Open the demo switcher (the round button on the right edge) and tap **Resetuj demo podatke**.
   Every date is built from today, so a fresh reset always looks current.
3. Any 6 digits work as the SMS code, and the screen says so. `000000` shows the wrong-code
   state.

The switcher can jump to any role or screen at any point, so you can skip parts or go back to them.

## 1. The parent finds a venue (3 min)

Role: **Roditelj**.

1. **Home**: pick a weekend chip, set the number of kids, choose a neighborhood (Liman), then tap
   **Pronađi**.
2. **Results**: only venues with a free slot that day are listed, with prices, ratings and the map.
   Point out the filters (Dvorište, Parking, Klima) and the price pins on the map.
3. Open **Igraonica Balončić**: photos, packages, the rules and deposit terms, reviews, and the
   free slots for the chosen day.
4. Tap a slot, then **Pošalji upit**. Go through the 3 steps (package and extras, child's name and
   age, phone with the SMS code) and send.
5. The confirmation leads to the **tracking page**: "Čeka odgovor rođendaonice".

Point to make: the parent sees real free slots and a clear price before asking. No phone tag.

## 2. The owner answers (4 min)

Switcher: **Vlasnik** (Marija, who owns Lunapark Liman and Igraonica Balončić).

1. **Panel home**: the new inquiry is at the top, with how long it has been waiting.
2. Open it and tap **Prihvati**. The slot is held and the parent is asked for the deposit.
3. Switch back to **Roditelj** → **Moje proslave**: the tracking page now says "Čeka se kapara".
4. Back as **Vlasnik**, mark **Kapara primljena**. The party is confirmed on both sides.
5. **Kalendar**: the slot is booked. Show the day, week and month views, and block a slot (for
   example for a private event).

Point to make: one place for inquiries, the calendar and deposits, instead of Viber and a paper
diary.

## 3. What the owner gets besides inquiries (3 min)

Still as **Vlasnik**:

1. **Statistika**: profile views, inquiries, bookings and how many inquiries became bookings, by
   month.
2. **Predlozi**: what parents in the city are asking for (Saturday afternoons, a 6 pm start on
   weekdays, parties for the youngest) and what the venue could add.
3. **Kalendar za vaš sajt**: a widget with free slots for the venue's own website or Instagram.
4. **Pretplata**: plans, invoices and card payment.

## 4. Getting a venue onto the site (3 min)

1. Switcher → **Poziv za preuzimanje profila**: the owner opens the invitation link, sets a
   password and the profile is theirs. This is how the admin brings in venues that already exist.
2. Switcher → **Novi prostor (čarobnjak)**: the 8-step wizard. **Pošalji na proveru** at the end.
3. Switcher → **Admin portala** → **Na proveri**: the new profile is in the queue. Approve it, and
   it appears on the public neighborhood page right away.
4. Also in the queue: **Lunapark Liman** with highlighted changes (old and new cover, word-level
   changes in the description). Show **Vrati vlasniku** with a comment, then the owner's banner
   and "Pošalji izmene ponovo".

## 5. Extras for parents, if there is time (2 min)

Role: **Roditelj**, from the switcher's quick jumps:

- **Uporedi 3 rođendaonice**, side by side.
- **Plan proslave**: venue, cake, catering and an animator in one request.
- **Pozivnica**: a digital invitation with RSVPs and a guest list.
- **Podsetnik za rođendan**: a reminder before next year's birthday, which brings the parent back.
- **Ocena posle proslave**: only parents who celebrated through the site can leave a review.

## Closing

End on the owner's panel home or on the public profile of the owner's own type of venue, and
reset the demo for the next meeting.

## Hosting (optional)

`npm run build` produces a static site in `dist/` (the `browser` folder inside it). Any static
host works:

- **Cloudflare Pages** or **Netlify**: upload the `browser` folder (drag and drop works on both).
  Netlify needs a `_redirects` file with `/* /index.html 200` so that deep links like
  `/prostor/lunapark-liman` load the app. Cloudflare Pages serves `index.html` for unknown paths
  on its own.
- The demo data lives in each visitor's browser, so every viewer starts from the seed.
