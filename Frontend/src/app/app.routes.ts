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
    path: '',
    component: PublicShell,
    children: [
      soon('', 'Početna'),
      soon('rodjendaonice', 'Izaberite grad'),
      soon('rodjendaonice/:city', 'Rođendaonice'),
      soon('pretraga', 'Rezultati pretrage'),
      soon('prostor/:slug', 'Profil prostora'),
      soon('usluga/:slug', 'Profil usluge'),
      soon('upit/:slug', 'Slanje upita'),
      soon('pracenje/:token', 'Praćenje upita'),
      soon('moje-proslave', 'Moje proslave'),
      soon('sacuvano', 'Sačuvano'),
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
