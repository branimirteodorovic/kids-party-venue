import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  model,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';

export type MarkerState = 'free' | 'full';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  /** Price on the pin, e.g. "1.200 din". */
  label: string;
  state: MarkerState;
  /** A free venue with a last-minute or special offer: orange, with the offer price. */
  offer?: boolean;
}

const ZAP =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>';

const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

function markerHtml(m: MapMarker, selected: boolean): string {
  if (selected) {
    return `<span class="flex flex-col items-center -translate-x-1/2 -translate-y-full w-max">
      <span class="inline-flex h-10 items-center gap-1 rounded-full bg-primary-600 px-3.5 font-bold text-white shadow-[0_4px_12px_rgb(91_60_196/0.4)]">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>${m.label}</span>
      <span class="h-0 w-0 border-x-8 border-t-[9px] border-x-transparent border-t-primary-600"></span></span>`;
  }
  if (m.state === 'full') {
    return `<span class="flex flex-col items-center -translate-x-1/2 -translate-y-full w-max">
      <span class="inline-flex h-8 items-center rounded-full border-[1.5px] border-dashed border-text-disabled bg-surface-sunken px-2.5 text-caption font-bold text-disabled-fg line-through shadow-marker">${m.label}</span>
      <span class="h-0 w-0 border-x-6 border-t-[7px] border-x-transparent border-t-text-disabled"></span></span>`;
  }
  if (m.offer) {
    return `<span class="flex flex-col items-center -translate-x-1/2 -translate-y-full w-max">
      <span class="inline-flex h-8 items-center gap-1 rounded-full border-[1.5px] border-accent-700 bg-accent-700 px-2.5 text-caption font-bold text-white shadow-marker hover:bg-accent-800">${ZAP}${m.label}</span>
      <span class="h-0 w-0 border-x-6 border-t-[7px] border-x-transparent border-t-accent-700"></span></span>`;
  }
  return `<span class="flex flex-col items-center -translate-x-1/2 -translate-y-full w-max">
    <span class="inline-flex h-8 items-center rounded-full border-[1.5px] border-border-input bg-white px-2.5 text-caption font-bold text-text shadow-marker hover:border-primary-600">${m.label}</span>
    <span class="h-0 w-0 border-x-6 border-t-[7px] border-x-transparent border-t-border-input"></span></span>`;
}

/**
 * Leaflet map whose pins carry the price. Selected is purple and bigger; full is grey and struck
 * through; an offer is orange.
 */
@Component({
  selector: 'app-venue-map',
  template: `<div #map class="size-full"></div>`,
  host: { class: 'relative block overflow-hidden bg-[#EEF1E8]' },
})
export class VenueMap {
  readonly markers = input.required<MapMarker[]>();
  readonly selectedId = model<string | undefined>();
  readonly center = input<[number, number]>([45.2551, 19.8451]);
  readonly zoom = input(13);

  private readonly el = viewChild.required<ElementRef<HTMLElement>>('map');
  private map?: L.Map;
  private layer?: L.LayerGroup;
  private lastKey = '';

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      this.map = L.map(this.el().nativeElement, {
        center: this.center(),
        zoom: this.zoom(),
        zoomControl: true,
        attributionControl: true,
        scrollWheelZoom: false,
      });
      L.tileLayer(TILE_URL, {
        maxZoom: 18,
        attribution: '&copy; OpenStreetMap',
      }).addTo(this.map);
      this.map.attributionControl.setPrefix('Leaflet');
      this.layer = L.layerGroup().addTo(this.map);
      this.render();
      setTimeout(() => {
        this.map?.invalidateSize();
        this.fit();
      }, 60);
    });
    effect(() => {
      this.markers();
      this.selectedId();
      this.render();
    });
    effect(() => {
      // A new set of pins (new search): zoom to fit them.
      const key = this.markers()
        .map((m) => m.id)
        .join();
      if (this.map && key !== this.lastKey) {
        this.lastKey = key;
        this.fit();
      }
    });
    destroyRef.onDestroy(() => this.map?.remove());
  }

  /** Call after the container changes size (e.g. a tab became visible). */
  invalidate() {
    setTimeout(() => {
      this.map?.invalidateSize();
      this.fit();
    }, 30);
  }

  private fit() {
    const pts = this.markers().map((m) => L.latLng(m.lat, m.lng));
    if (this.map && pts.length > 1) {
      this.map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 14 });
    }
  }

  private render() {
    if (!this.layer) return;
    this.layer.clearLayers();
    const selected = this.selectedId();
    for (const m of this.markers()) {
      const isSelected = m.id === selected;
      const marker = L.marker([m.lat, m.lng], {
        icon: L.divIcon({ html: markerHtml(m, isSelected), className: '', iconSize: [0, 0] }),
        zIndexOffset: isSelected ? 1000 : 0,
        keyboard: true,
        title: m.offer ? `${m.label}, ponuda` : m.label,
      });
      marker.on('click', () => this.selectedId.set(m.id));
      marker.addTo(this.layer);
    }
  }
}
