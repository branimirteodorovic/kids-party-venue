import { Inquiry, Provider } from '../../../core/models';
import { AvailabilityData, slotsFor } from '../../../core/domain/availability';
import { formatDin } from '../../../shared/util/format';
import { dueText } from '../shared/panel-format';

export type OwnerSlotKind = 'free' | 'inquiry' | 'held' | 'booked' | 'manual' | 'closed';

export interface OwnerSlot {
  id: string;
  date: string;
  start: string;
  end: string;
  kind: OwnerSlotKind;
  title?: string;
  note?: string;
  inquiry?: Inquiry;
  blockId?: string;
}

export const SLOT_LOOK: Record<
  OwnerSlotKind,
  { label: string; icon: string; box: string; tone: string }
> = {
  free: {
    label: 'Slobodno',
    icon: 'circle-check',
    box: 'border-[1.5px] border-border-strong bg-surface',
    tone: 'text-success-fg',
  },
  inquiry: {
    label: 'Upit',
    icon: 'inbox',
    box: 'border-[1.5px] border-info-border bg-info-bg',
    tone: 'text-info-fg',
  },
  held: {
    label: 'Zadržano · čeka se kapara',
    icon: 'clock',
    box: 'border-[1.5px] border-warning-border bg-warning-bg',
    tone: 'text-warning-fg',
  },
  booked: {
    label: 'Rezervisano',
    icon: 'check',
    box: 'border-[1.5px] border-success-border bg-success-bg',
    tone: 'text-success-fg',
  },
  manual: {
    label: 'Zauzeto ručno',
    icon: 'phone',
    box: 'border-[1.5px] border-border-strong bg-[repeating-linear-gradient(135deg,var(--color-surface-sunken)_0_6px,#E9E2D9_6px_12px)]',
    tone: 'text-text-secondary',
  },
  closed: {
    label: 'Zatvoreno',
    icon: 'lock',
    box: 'border-[1.5px] border-dashed border-border-input bg-[#ECE6DF]',
    tone: 'text-text-secondary',
  },
};

/** The owner's view of a day: who is in each slot, not just "taken". */
export function ownerSlots(provider: Provider, date: string, data: AvailabilityData): OwnerSlot[] {
  return slotsFor(provider, date, data).map((s) => {
    const base = { id: s.id, date: s.date, start: s.start, end: s.end, blockId: s.blockId };
    if (s.inquiryId) {
      const q = data.inquiries.find((i) => i.id === s.inquiryId)!;
      if (q.status === 'New' || q.status === 'Seen') {
        return {
          ...base,
          kind: 'inquiry' as const,
          title: q.parentName,
          note: `${q.kids} dece · odgovor do ${dueText(q.respondBy)}`,
          inquiry: q,
        };
      }
      if (q.status === 'AwaitingDeposit') {
        return {
          ...base,
          kind: 'held' as const,
          title: q.parentName,
          note: `${q.kids} dece · kapara ističe ${q.depositDueAt ? dueText(q.depositDueAt) : ''}`,
          inquiry: q,
        };
      }
      return {
        ...base,
        kind: 'booked' as const,
        title: q.parentName,
        note: `${q.kids} dece · ${q.status === 'PaidInFull' ? 'plaćeno u celosti' : `kapara ${formatDin(q.deposit)} primljena`}`,
        inquiry: q,
      };
    }
    if (s.status === 'closed') {
      return {
        ...base,
        kind: 'closed' as const,
        title: s.note && s.note !== 'Zatvoreno' ? s.note : undefined,
      };
    }
    if (s.status === 'booked') {
      const name = s.note?.replace('Telefonom · ', '');
      return {
        ...base,
        kind: 'manual' as const,
        title: name ?? 'Zauzeto',
        note: 'zakazano telefonom',
      };
    }
    return { ...base, kind: 'free' as const };
  });
}
