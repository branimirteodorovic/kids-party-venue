import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, ResolveFn } from '@angular/router';
import { DemoStore } from './demo/demo-store';

const SITE = 'Slavljenik.rs';

/** "Igraonica Balončić · Slavljenik.rs" */
export function providerTitle(fallback: string): ResolveFn<string> {
  return (route: ActivatedRouteSnapshot) => {
    const slug = route.paramMap.get('slug');
    const p = inject(DemoStore)
      .providers()
      .find((x) => x.slug === slug);
    return `${p?.name ?? fallback} · ${SITE}`;
  };
}

/** "Rođendaonice u Novom Sadu" or "Rođendaonice na Limanu, Novi Sad" */
export const cityTitle: ResolveFn<string> = (route) => {
  const city = inject(DemoStore)
    .cities()
    .find((c) => c.slug === route.paramMap.get('citySlug'));
  if (!city) return `Rođendaonice · ${SITE}`;
  const district = city.districts.find((d) => d.slug === route.paramMap.get('districtSlug'));
  return district
    ? `Rođendaonice ${district.locative}, ${city.name} · ${SITE}`
    : `Rođendaonice ${city.locative} · ${SITE}`;
};
