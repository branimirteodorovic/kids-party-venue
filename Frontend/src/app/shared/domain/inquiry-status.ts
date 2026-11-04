import { BadgeTone } from '../ui/badge/badge';

export type InquiryStatus =
  | 'New'
  | 'Seen'
  | 'AwaitingDeposit'
  | 'DepositPaid'
  | 'PaidInFull'
  | 'Completed'
  | 'CancelledRefunded'
  | 'CancelledForfeited'
  | 'Declined'
  | 'Expired'
  | 'Archived';

export interface InquiryStatusMeta {
  /** Shown in the provider panel. */
  label: string;
  /** Shown to the parent on the tracking page. */
  parentLabel: string;
  tone: BadgeTone;
  icon: string;
}

/** Statuses that still hold a slot in the calendar. */
export const ACTIVE_STATUSES: readonly InquiryStatus[] = [
  'New',
  'Seen',
  'AwaitingDeposit',
  'DepositPaid',
  'PaidInFull',
];

/** Statuses that are a confirmed booking. */
export const BOOKED_STATUSES: readonly InquiryStatus[] = ['DepositPaid', 'PaidInFull', 'Completed'];

export const INQUIRY_STATUS_META: Record<InquiryStatus, InquiryStatusMeta> = {
  New: { label: 'Novi upit', parentLabel: 'Upit je poslat', tone: 'info', icon: 'mail' },
  Seen: { label: 'Pročitan', parentLabel: 'Vlasnik je pročitao upit', tone: 'info', icon: 'eye' },
  AwaitingDeposit: {
    label: 'Čeka se kapara',
    parentLabel: 'Čeka se vaša kapara',
    tone: 'warning',
    icon: 'hourglass',
  },
  DepositPaid: {
    label: 'Potvrđeno',
    parentLabel: 'Potvrđeno',
    tone: 'success',
    icon: 'circle-check',
  },
  PaidInFull: {
    label: 'Plaćeno u celosti',
    parentLabel: 'Plaćeno u celosti',
    tone: 'paid',
    icon: 'banknote',
  },
  Completed: { label: 'Održano', parentLabel: 'Održano', tone: 'completed', icon: 'flag' },
  CancelledRefunded: {
    label: 'Otkazano · vraćeno',
    parentLabel: 'Otkazano · kapara vraćena',
    tone: 'refunded',
    icon: 'undo-2',
  },
  CancelledForfeited: {
    label: 'Otkazano · kapara zadržana',
    parentLabel: 'Otkazano · kapara zadržana',
    tone: 'danger',
    icon: 'circle-x',
  },
  Declined: {
    label: 'Odbijeno',
    parentLabel: 'Termin nije dostupan',
    tone: 'muted',
    icon: 'circle-minus',
  },
  Expired: { label: 'Isteklo', parentLabel: 'Isteklo', tone: 'muted', icon: 'clock' },
  Archived: { label: 'Arhivirano', parentLabel: 'Arhivirano', tone: 'muted', icon: 'archive' },
};
