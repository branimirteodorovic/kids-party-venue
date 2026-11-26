import { CalendarBlock, Inquiry, Provider } from '../models';
import { ACTIVE_STATUSES } from '../../shared/domain/inquiry-status';
import { addDays, weekday } from '../../shared/util/dates';
import { chance } from '../../demo/seed/random';
import { DayAvailability } from '../../shared/ui/form/month-calendar';

export type SlotStatus = 'free' | 'pending' | 'booked' | 'closed';

export interface ProviderSlot {
  id: string;
  date: string;
  start: string;
  end: string;
  status: SlotStatus;
  inquiryId?: string;
  blockId?: string;
  /** Owner view: "Mia, 6 god. · Potvrđeno", or the note of a hand-made block. */
  note?: string;
}

export interface AvailabilityData {
  inquiries: Inquiry[];
  blocks: CalendarBlock[];
}

export function slotId(providerId: string, date: string, start: string): string {
  return `${providerId}|${date}|${start}`;
}

/** Every slot of a day with its state, from the weekly schedule, inquiries and the owner's blocks. */
export function slotsFor(provider: Provider, date: string, data: AvailabilityData): ProviderSlot[] {
  const templates = provider.schedule[weekday(date)] ?? [];
  const dayBlock = data.blocks.find(
    (b) => b.providerId === provider.id && b.date === date && !b.start,
  );
  return templates.map((t) => {
    const id = slotId(provider.id, date, t.start);
    const base = { id, date, start: t.start, end: t.end };
    const inquiry = data.inquiries.find(
      (i) =>
        i.providerId === provider.id &&
        i.date === date &&
        i.start === t.start &&
        ACTIVE_STATUSES.includes(i.status),
    );
    if (inquiry) {
      const pending = inquiry.status === 'New' || inquiry.status === 'Seen';
      return { ...base, status: pending ? 'pending' : 'booked', inquiryId: inquiry.id };
    }
    if (dayBlock) {
      return { ...base, status: 'closed', blockId: dayBlock.id, note: dayBlock.note };
    }
    const block = data.blocks.find(
      (b) => b.providerId === provider.id && b.date === date && b.start === t.start,
    );
    if (block) {
      return {
        ...base,
        status: block.kind === 'closed' ? 'closed' : 'booked',
        blockId: block.id,
        note: block.note,
      };
    }
    // Owned providers get real blocks in the seed instead, so the owner sees who is in each slot.
    if (provider.occupancy > 0 && !provider.ownerId) {
      const c = chance(id);
      if (c < provider.occupancy) return { ...base, status: 'booked' };
      if (c < provider.occupancy + 0.05) return { ...base, status: 'pending' };
    }
    return { ...base, status: 'free' };
  });
}

export function dayAvailability(
  provider: Provider,
  date: string,
  data: AvailabilityData,
): DayAvailability {
  const slots = slotsFor(provider, date, data);
  if (!slots.length || slots.every((s) => s.status === 'closed')) return 'closed';
  return slots.some((s) => s.status === 'free') ? 'free' : 'full';
}

export function freeSlots(
  provider: Provider,
  date: string,
  data: AvailabilityData,
): ProviderSlot[] {
  return slotsFor(provider, date, data).filter((s) => s.status === 'free');
}

/** The first day from `from` (inclusive) with at least one free slot, within `days`. */
export function nextFreeDay(
  provider: Provider,
  from: string,
  data: AvailabilityData,
  days = 30,
): string | undefined {
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i);
    if (freeSlots(provider, date, data).length) return date;
  }
  return undefined;
}

export function availabilityMap(
  provider: Provider,
  from: string,
  days: number,
  data: AvailabilityData,
): Record<string, DayAvailability> {
  const result: Record<string, DayAvailability> = {};
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i);
    result[date] = dayAvailability(provider, date, data);
  }
  return result;
}

export type TimeOfDay = 'any' | 'morning' | 'afternoon' | 'evening';

export const TIME_OF_DAY: { id: TimeOfDay; label: string; short: string }[] = [
  { id: 'any', label: 'Bilo kada', short: 'ceo dan' },
  { id: 'morning', label: 'Pre podne', short: 'pre podne' },
  { id: 'afternoon', label: 'Posle podne', short: 'posle podne' },
  { id: 'evening', label: 'Uveče', short: 'uveče' },
];

export function matchesTime(start: string, time: TimeOfDay): boolean {
  const hour = Number(start.slice(0, 2));
  switch (time) {
    case 'morning':
      return hour < 13;
    case 'afternoon':
      return hour >= 12 && hour < 18;
    case 'evening':
      return hour >= 17;
    default:
      return true;
  }
}
