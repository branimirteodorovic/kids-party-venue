import { Router, Routes } from '@angular/router';
import { inject } from '@angular/core';
import { SessionService } from './core/session';
import { PublicShell } from './layout/public-shell';
import { PanelShell } from './layout/panel-shell';
import { AdminShell } from './layout/admin-shell';
import { Placeholder } from './features/dev/placeholder';
import { cityTitle, providerTitle } from './page-titles';

/** A route whose screen isn't built yet. */
function soon(path: string, title: string) {
  return { path, component: Placeholder, data: { title }, title: `${title} · Slavljenik.rs` };
}

/** The panel needs a signed-in owner; entering it switches the demo to the owner role. */
function ownerOnly() {
  const session = inject(SessionService);
  if (!session.session().ownerSignedIn) {
    return inject(Router).parseUrl('/prijava');
  }
  if (session.role() !== 'owner') session.setRole('owner');
  return true;
}

export const routes: Routes = [
  {
    path: 'styleguide',
    loadComponent: () => import('./features/dev/styleguide/styleguide').then((m) => m.Styleguide),
    title: 'Stilski vodič · Slavljenik.rs',
  },
  {
    path: 'panel',
    component: PanelShell,
    canActivate: [ownerOnly],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/panel/dashboard/dashboard').then((m) => m.Dashboard),
        title: 'Početna · Panel',
      },
      {
        path: 'upiti',
        loadComponent: () =>
          import('./features/panel/inquiries/inquiries-page').then((m) => m.InquiriesPage),
        title: 'Upiti · Panel',
      },
      {
        path: 'upiti/:id',
        loadComponent: () =>
          import('./features/panel/inquiries/inquiries-page').then((m) => m.InquiriesPage),
        title: 'Upit · Panel',
      },
      {
        path: 'kalendar',
        loadComponent: () =>
          import('./features/panel/calendar/calendar-page').then((m) => m.CalendarPage),
        title: 'Kalendar · Panel',
      },
      {
        path: 'kalendar/podesavanje',
        loadComponent: () =>
          import('./features/panel/calendar/calendar-setup').then((m) => m.CalendarSetup),
        title: 'Podešavanje kalendara · Panel',
      },
      {
        path: 'profil',
        loadComponent: () =>
          import('./features/panel/profile/profile-page').then((m) => m.ProfilePage),
        title: 'Profil · Panel',
      },
      {
        path: 'profil/korak/:step',
        loadComponent: () =>
          import('./features/panel/profile/profile-wizard').then((m) => m.ProfileWizard),
        title: 'Profil · Panel',
      },
      {
        path: 'profil/ponude',
        loadComponent: () =>
          import('./features/panel/offers/offers-page').then((m) => m.OffersPage),
        title: 'Ponude · Panel',
      },
      {
        path: 'statistika',
        loadComponent: () => import('./features/panel/stats/stats-page').then((m) => m.StatsPage),
        title: 'Statistika · Panel',
      },
      {
        path: 'predlozi',
        loadComponent: () =>
          import('./features/panel/suggestions/suggestions-page').then((m) => m.SuggestionsPage),
        title: 'Predlozi · Panel',
      },
      {
        path: 'pretplata',
        loadComponent: () =>
          import('./features/panel/subscription/subscription-page').then((m) => m.SubscriptionPage),
        title: 'Pretplata · Panel',
      },
      {
        path: 'pretplata/kartica',
        loadComponent: () =>
          import('./features/panel/subscription/card-payment').then((m) => m.CardPayment),
        title: 'Plaćanje karticom · Panel',
      },
      soon('podesavanja', 'Podešavanja'),
      soon('pomoc', 'Pomoć'),
      {
        path: 'vise',
        loadComponent: () => import('./features/panel/more/more').then((m) => m.PanelMore),
        title: 'Više · Panel',
      },
      {
        path: 'novi-prostor',
        loadComponent: () =>
          import('./features/panel/profile/profile-page').then((m) => m.NewProvider),
      },
      {
        path: 'kalendar-za-sajt',
        loadComponent: () =>
          import('./features/panel/widget/website-calendar').then((m) => m.WebsiteCalendar),
        title: 'Kalendar za vaš sajt · Panel',
      },
    ],
  },
  {
    path: 'admin',
    component: AdminShell,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/admin/overview/admin-overview').then((m) => m.AdminOverview),
        title: 'Pregled · Admin',
      },
      {
        path: 'na-proveri',
        loadComponent: () =>
          import('./features/admin/review/review-queue').then((m) => m.ReviewQueue),
        title: 'Na proveri · Admin',
      },
      {
        path: 'na-proveri/:id',
        loadComponent: () =>
          import('./features/admin/review/review-queue').then((m) => m.ReviewQueue),
        title: 'Na proveri · Admin',
      },
      {
        path: 'ponudjaci',
        loadComponent: () =>
          import('./features/admin/providers/providers-page').then((m) => m.ProvidersPage),
        title: 'Ponuđači · Admin',
      },
      {
        path: 'ponudjaci/:id',
        loadComponent: () =>
          import('./features/admin/providers/provider-detail').then((m) => m.ProviderDetail),
        title: 'Ponuđač · Admin',
      },
      {
        path: 'ponudjaci/:id/:tab',
        loadComponent: () =>
          import('./features/admin/providers/provider-detail').then((m) => m.ProviderDetail),
        title: 'Ponuđač · Admin',
      },
      {
        path: 'novi-ponudjac',
        loadComponent: () =>
          import('./features/admin/new-provider/new-provider').then((m) => m.NewProvider),
        title: 'Novi ponuđač · Admin',
      },
      {
        path: 'potencijalni',
        loadComponent: () =>
          import('./features/admin/prospects/prospects-page').then((m) => m.ProspectsPage),
        title: 'Potencijalni ponuđači · Admin',
      },
      {
        path: 'uplate',
        loadComponent: () =>
          import('./features/admin/payments/payments-page').then((m) => m.PaymentsPage),
        title: 'Pretplate i uplate · Admin',
      },
      {
        path: 'recenzije',
        loadComponent: () =>
          import('./features/admin/reviews/admin-reviews').then((m) => m.AdminReviews),
        title: 'Recenzije · Admin',
      },
      {
        path: 'ponude',
        loadComponent: () =>
          import('./features/admin/offers/admin-offers').then((m) => m.AdminOffers),
        title: 'Ponude · Admin',
      },
      {
        path: 'gradovi',
        loadComponent: () =>
          import('./features/admin/cities/cities-page').then((m) => m.CitiesPage),
        title: 'Gradovi · Admin',
      },
      {
        path: 'gradovi/:id',
        loadComponent: () =>
          import('./features/admin/cities/cities-page').then((m) => m.CitiesPage),
        title: 'Gradovi · Admin',
      },
      {
        path: 'sifarnici',
        loadComponent: () =>
          import('./features/admin/catalogs/catalogs-page').then((m) => m.CatalogsPage),
        title: 'Šifarnici · Admin',
      },
      {
        path: 'vise',
        loadComponent: () => import('./features/admin/more/admin-more').then((m) => m.AdminMore),
        title: 'Više · Admin',
      },
    ],
  },
  {
    path: 'k/:slug',
    loadComponent: () => import('./features/widget/widget-page').then((m) => m.WidgetPage),
    title: 'Slobodni termini · Slavljenik.rs',
  },
  {
    path: 'prijava',
    loadComponent: () => import('./features/auth/auth-pages').then((m) => m.SignIn),
    title: 'Prijava za ponuđače · Slavljenik.rs',
  },
  {
    path: 'registracija',
    loadComponent: () => import('./features/auth/sign-up').then((m) => m.SignUp),
    title: 'Prijavite rođendaonicu · Slavljenik.rs',
  },
  {
    path: 'poziv/:token',
    loadComponent: () => import('./features/auth/auth-pages').then((m) => m.Invite),
    title: 'Preuzmite svoj profil · Slavljenik.rs',
  },
  {
    path: 'podsetnik/:child/obavestenje',
    loadComponent: () =>
      import('./features/public/account/reminder-page').then((m) => m.ReminderNotification),
    title: 'Obaveštenje · Slavljenik.rs',
  },
  {
    path: 'p/:code',
    loadComponent: () =>
      import('./features/public/invitation/invitation-guest').then((m) => m.InvitationGuest),
    title: 'Pozivnica za rođendan',
  },
  {
    path: 'upit/:slug',
    loadComponent: () =>
      import('./features/public/inquiry/inquiry-flow').then((m) => m.InquiryFlow),
    title: 'Slanje upita · Slavljenik.rs',
  },
  {
    path: 'pretraga',
    loadComponent: () => import('./features/public/results/results').then((m) => m.Results),
    title: 'Slobodne rođendaonice · Slavljenik.rs',
  },
  {
    path: '',
    component: PublicShell,
    children: [
      {
        path: '',
        loadComponent: () => import('./features/public/home/home').then((m) => m.Home),
        title: 'Slavljenik.rs — slobodne rođendaonice za vaš datum',
      },
      {
        path: 'rodjendaonice',
        loadComponent: () => import('./features/public/city/city-list').then((m) => m.CityList),
        title: 'Izaberite grad · Slavljenik.rs',
      },
      {
        path: 'rodjendaonice/:citySlug',
        loadComponent: () => import('./features/public/city/city-page').then((m) => m.CityPage),
        title: cityTitle,
      },
      {
        path: 'rodjendaonice/:citySlug/:districtSlug',
        loadComponent: () => import('./features/public/city/city-page').then((m) => m.CityPage),
        title: cityTitle,
      },
      {
        path: 'prostor/:slug',
        loadComponent: () =>
          import('./features/public/profile/venue-profile').then((m) => m.VenueProfile),
        title: providerTitle('Profil prostora'),
      },
      {
        path: 'usluga/:slug',
        loadComponent: () =>
          import('./features/public/profile/service-profile').then((m) => m.ServiceProfile),
        title: providerTitle('Profil usluge'),
      },
      {
        path: 'pracenje/:token',
        loadComponent: () => import('./features/public/tracking/tracking').then((m) => m.Tracking),
        title: 'Praćenje upita · Slavljenik.rs',
      },
      {
        path: 'pracenje/:token/izmena',
        loadComponent: () =>
          import('./features/public/tracking/guest-change').then((m) => m.GuestChange),
        title: 'Izmena broja gostiju · Slavljenik.rs',
      },
      {
        path: 'ocena/:token',
        loadComponent: () =>
          import('./features/public/review/review-page').then((m) => m.ReviewPage),
        title: 'Ocena proslave · Slavljenik.rs',
      },
      {
        path: 'uporedi',
        loadComponent: () =>
          import('./features/public/compare/compare-page').then((m) => m.ComparePage),
        title: 'Uporedi rođendaonice · Slavljenik.rs',
      },
      {
        path: 'nalog',
        loadComponent: () =>
          import('./features/public/account/account-page').then((m) => m.AccountPage),
        title: 'Moj nalog · Slavljenik.rs',
      },
      {
        path: 'podsetnik/:child',
        loadComponent: () =>
          import('./features/public/account/reminder-page').then((m) => m.ReminderPage),
        title: 'Podsetnik za rođendan · Slavljenik.rs',
      },
      {
        path: 'pozivnica/nova',
        loadComponent: () =>
          import('./features/public/invitation/invitation-editor').then((m) => m.InvitationEditor),
        title: 'Pozivnica · Slavljenik.rs',
      },
      {
        path: 'pozivnica/:id/gosti',
        loadComponent: () =>
          import('./features/public/invitation/invitation-guests').then((m) => m.InvitationGuests),
        title: 'Gosti · Slavljenik.rs',
      },
      {
        path: 'predlog',
        loadComponent: () =>
          import('./features/public/assistant/assistant-page').then((m) => m.AssistantPage),
        title: 'Predlog proslave · Slavljenik.rs',
      },
      {
        path: 'plan',
        loadComponent: () => import('./features/public/plan/plan-page').then((m) => m.PlanPage),
        title: 'Plan proslave · Slavljenik.rs',
      },
      {
        path: 'plan/:token',
        loadComponent: () =>
          import('./features/public/plan/plan-tracking').then((m) => m.PlanTracking),
        title: 'Vaš plan proslave · Slavljenik.rs',
      },
      {
        path: 'moje-proslave',
        loadComponent: () =>
          import('./features/public/tracking/my-parties').then((m) => m.MyParties),
        title: 'Moje proslave · Slavljenik.rs',
      },
      {
        path: 'sacuvano',
        loadComponent: () => import('./features/public/saved/saved').then((m) => m.Saved),
        title: 'Sačuvano · Slavljenik.rs',
      },
      {
        path: 'za-ponudjace',
        loadComponent: () =>
          import('./features/public/for-providers/for-providers').then((m) => m.ForProviders),
        title: 'Za ponuđače · Slavljenik.rs',
      },
      soon('saveti', 'Saveti za proslave'),
      soon('uslovi', 'Uslovi korišćenja'),
      soon('privatnost', 'Privatnost'),
      soon('**', 'Stranica ne postoji'),
    ],
  },
];
