# Demo script

A walkthrough of about 18 minutes for a party-venue owner. It works the same on a phone and a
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

1. **Home**: pick **next** weekend's chip (this weekend's free slots are kept for part 3), set the
   number of kids, choose a neighborhood (Adice), then tap **Pronađi**.
2. **Results**: only venues with a free slot that day are listed, with prices, ratings and the map.
   Point out the filters (Dvorište, Parking, Klima) and the price pins on the map.
3. Open **Loompa Land** (the venue you are pitching to, with photos from their own gallery, so
   the inquiry reaches their panel in part 2): photos, packages, the rules and deposit terms,
   reviews, and the free slots for the chosen day. The packages and prices are made up; say so.
4. Tap a slot, then **Pošalji upit**. Go through the 3 steps (package and extras, child's name and
   age, phone with the SMS code) and send.
5. The confirmation leads to the **tracking page**: "Čeka odgovor rođendaonice".

Point to make: the parent sees real free slots and a clear price before asking. No phone tag.

## 2. The owner answers (4 min)

Switcher: **Vlasnik** (the Loompa Land account; the panel opens on Loompa Land).

1. **Panel home**: the new inquiry is under "Čeka vaš odgovor", marked "Novi upit · upravo". The
   list is sorted by answer deadline, so it comes last.
2. Open it and tap **Prihvati**. The slot is held and the parent is asked for the deposit.
3. Switch back to **Roditelj** → **Moje proslave**: the tracking page now says "Čeka se kapara".
4. Back as **Vlasnik**, tap **Kapara primljena**, choose how the money came and tap **Sačuvaj —
   kapara primljena**. The party is confirmed on both sides.
5. **Kalendar**: tap next Saturday in the month view, and the slot is booked. Switch between the day
   and week views, and close a free slot (tap it, then **Zatvori termin**).

Point to make: one place for inquiries, the calendar and deposits, instead of Viber and a paper
diary.

## 3. A free Saturday becomes a booking (3 min)

Still as **Vlasnik**.

1. **Panel home**: the card says how many slots are still free this weekend. Tap **Napravi last
   minute ponudu**. A page with only this weekend's free slots opens, all of them already picked
   (**Prikaži i ostale dane** adds the rest of the week).
2. Leave one Saturday slot picked, tap **Dalje**, choose **−20%** and show the preview: the
   price parents will see, with the regular price crossed out. Tap **Objavi ponudu**.
3. Switcher: **Roditelj** → **Početna**. The slot is in "Last minute ovog vikenda u Novom Sadu".
   Point out **Sve ponude** (search with "Samo ponude" on) and the badge on the result card.
4. Open the slot from the strip, then **Pošalji upit**. The total shows the offer, with the regular
   price crossed out. Send it (any 6 digits as the SMS code).
5. Switcher: **Vlasnik** → **Upiti**. The new inquiry shows the offer price and "Last minute
   −20%"; open it to see the regular price crossed out. The slot now has an inquiry on it, so it
   drops out of the offer by itself, and the panel home counts one free slot less.
6. If there is time: **Profil** → **Ponude**, the special offers (for example "Radnim danima
   posle podne −15%"), at most 3 at a time. Ending one never changes inquiries already sent.

Point to make: empty slots are lost money. Two taps turn them into a discount that parents see
right away, and only the venues on the Pro plan get it.

Admin side, if asked: switcher → **Admin portala** → **Ponude** lists every running offer and
can take one down with a reason; the owner sees why on the Ponude page.

## 4. What the owner gets besides inquiries (3 min)

Still as **Vlasnik**:

1. **Statistika**: profile views, inquiries, bookings and how many inquiries became bookings, by
   month.
2. **Predlozi**: what parents in the city are asking for (Saturday afternoons, a 6 pm start on
   weekdays, parties for the youngest) and what the venue could add.
3. **Kalendar za vaš sajt**: a widget with free slots for the venue's own website or Instagram.
4. **Pretplata**: plans, invoices and card payment.

## 5. Getting a venue onto the site (3 min)

1. Switcher → **Poziv za preuzimanje profila**: the owner opens the invitation link, sets a
   password and the profile is theirs. This is how the admin brings in venues that already exist.
2. Switcher → **Novi prostor (čarobnjak)**: the 8-step wizard, which starts empty. Fill in the
   name, the neighborhood, the address and a short description, add photos with **Demo: dodaj
   primer slike** (3 times), and pick **Bez kapare** on the deposit step; the other steps can stay
   as they are. **Pošalji na proveru** at the end.
3. Switcher → **Admin portala** → **Na proveri**: the new profile is in the queue. **Odobri i
   objavi**, and it appears on the public neighborhood page right away.
4. Also in the queue: **Loompa Land** with highlighted changes (old and new cover, word-level
   changes in the description). Show **Vrati vlasniku** with a comment. As **Vlasnik**, switch the
   panel back to Loompa Land (the wizard left it on the new venue), open **Profil**, and show
   the banner with the comment and "Pošalji izmene ponovo".

## 6. Extras for parents, if there is time (2 min)

Role: **Roditelj**, from the switcher's quick jumps:

- **Uporedi 3 rođendaonice**, side by side.
- **Plan proslave**: venue, cake, catering and an animator in one request. The plan starts empty
  (add places with **U plan**); **Proslava sa 4 ponuđača (Vuk)** shows one already sent.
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
- **Azure Static Web Apps**: deploy the `browser` folder (for example with the Static Web Apps
  extension in VS Code or the `swa` CLI). `staticwebapp.config.json` is copied from `public/`
  into the build and sends deep links to `index.html`.
- The demo data lives in each visitor's browser, so every viewer starts from the seed.
