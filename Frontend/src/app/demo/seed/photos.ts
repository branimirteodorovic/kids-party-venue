import { PhotoData } from '../../shared/ui/media/photo';

/** Free photos from Unsplash (Unsplash License) under public/demo/photos, by seed label. */
const FILES: Record<string, string[]> = {
  'Glavna sala': ['sala-1', 'sala-2'],
  Dvorište: ['dvoriste-1', 'dvoriste-2'],
  Trampolina: ['trampolina-1', 'trampolina-2'],
  'Sto za slavljenika': ['sto-1', 'sto-2'],
  'Torta i sto': ['sto-1', 'sto-2'],
  'Kafić za roditelje': ['kafic-1', 'kafic-2'],
  Lavirint: ['lavirint-1', 'lavirint-2'],
  'Lavirint na tri nivoa': ['lavirint-3'],
  'Sala za žurke': ['zurke-1', 'zurke-2'],
  'Kutak za bebe': ['bebe-1', 'bebe-2'],
  Ulaz: ['ulaz-1', 'ulaz-2'],
  Dekoracija: ['dekoracija-1', 'dekoracija-2'],
  'Torta na stolu': ['torta-1', 'torta-2'],
  'Igra sa animatorom': ['animator-1', 'animator-2'],
  'Tematska torta': ['tematska-torta'],
  'Slatki sto': ['slatki-sto'],
  Mafini: ['mafini'],
  'Torta sa figuricama': ['torta-figurice'],
  'Torta sa jednorogom': ['torta-jednorog'],
  'Domaća torta': ['domaca-torta'],
  'Voćna torta': ['vocna-torta'],
  'Dečji meni': ['decji-meni'],
  'Hladna plata': ['hladna-plata'],
  Pite: ['pite'],
  'Mini burgeri': ['mini-burgeri'],
  'Voćni sto': ['vocni-sto'],
  Pica: ['pica'],
  Sokovi: ['sokovi'],
  'Klovn Žika': ['klovn'],
  'Oslikavanje lica': ['oslikavanje'],
  Princeza: ['princeza'],
  Superheroj: ['superheroj'],
  'Portret slavljenika': ['portret'],
  'Grupna fotografija': ['grupna'],
  'Luk od balona': ['luk-balona'],
  'Tematski sto': ['tematski-sto'],
};

export function photoUrl(label: string, variant = 0): string | undefined {
  const files = FILES[label];
  return files ? `demo/photos/${files[variant % files.length]}.webp` : undefined;
}

/** The same photo with its stock image, when the label has one. */
export function withPhoto(photo: PhotoData, variant = 0): PhotoData {
  const url = photo.url ?? photoUrl(photo.label, variant);
  return url ? { ...photo, url } : photo;
}
