import { Routes } from '@angular/router';
import { PublicShell } from './layout/public-shell';
import { PanelShell } from './layout/panel-shell';
import { AdminShell } from './layout/admin-shell';
import { Placeholder } from './features/dev/placeholder';

/** A route whose screen isn't built yet. */
function soon(path: string, title: string) {
  return { path, component: Placeholder, data: { title }, title: `${title} · Slavljenik.rs` };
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
    children: [
      soon('', 'Početna panela'),
      soon('upiti', 'Upiti'),
      soon('upiti/:id', 'Upit'),
      soon('kalendar', 'Kalendar'),
      soon('kalendar/podesavanje', 'Prvo podešavanje kalendara'),
      soon('profil', 'Profil'),
      soon('statistika', 'Statistika'),
      soon('predlozi', 'Predlozi'),
      soon('pretplata', 'Pretplata'),
      soon('podesavanja', 'Podešavanja'),
      soon('pomoc', 'Pomoć'),
      soon('vise', 'Više'),
      soon('novi-prostor', 'Novi prostor'),
    ],
  },
  {
    path: 'admin',
    component: AdminShell,
    children: [
      soon('', 'Pregled'),
      soon('na-proveri', 'Na proveri'),
      soon('ponudjaci', 'Ponuđači'),
      soon('novi-ponudjac', 'Novi ponuđač'),
      soon('potencijalni', 'Potencijalni ponuđači'),
      soon('uplate', 'Pretplate i uplate'),
      soon('recenzije', 'Recenzije'),
      soon('gradovi', 'Gradovi'),
      soon('sifarnici', 'Šifarnici'),
      soon('vise', 'Više'),
    ],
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
        title: 'Rođendaonice · Slavljenik.rs',
      },
      {
        path: 'rodjendaonice/:citySlug/:districtSlug',
        loadComponent: () => import('./features/public/city/city-page').then((m) => m.CityPage),
        title: 'Rođendaonice · Slavljenik.rs',
      },
      {
        path: 'prostor/:slug',
        loadComponent: () =>
          import('./features/public/profile/venue-profile').then((m) => m.VenueProfile),
        title: 'Profil prostora · Slavljenik.rs',
      },
      {
        path: 'usluga/:slug',
        loadComponent: () =>
          import('./features/public/profile/service-profile').then((m) => m.ServiceProfile),
        title: 'Profil usluge · Slavljenik.rs',
      },
      {
        path: 'pracenje/:token',
        loadComponent: () => import('./features/public/tracking/tracking').then((m) => m.Tracking),
        title: 'Praćenje upita · Slavljenik.rs',
      },
      soon('pracenje/:token/izmena', 'Izmena broja gostiju'),
      soon('ocena/:token', 'Ocena proslave'),
      soon('uporedi', 'Uporedi rođendaonice'),
      soon('plan', 'Plan proslave'),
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
      soon('za-ponudjace', 'Za ponuđače'),
      soon('prijava', 'Prijava'),
      soon('poziv/:token', 'Poziv'),
      soon('saveti', 'Saveti za proslave'),
      soon('uslovi', 'Uslovi korišćenja'),
      soon('privatnost', 'Privatnost'),
      soon('**', 'Stranica ne postoji'),
    ],
  },
];
