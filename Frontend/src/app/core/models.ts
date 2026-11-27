import { InquiryStatus } from '../shared/domain/inquiry-status';
import { PhotoData } from '../shared/ui/media/photo';

// ── Catalog ────────────────────────────────────────────────────────────────

export interface District {
  id: string;
  slug: string;
  name: string;
  /** "na Limanu", "u Centru" */
  locative: string;
}

export interface City {
  id: string;
  slug: string;
  name: string;
  /** "u Novom Sadu" */
  locative: string;
  /** Open for parents. Providers can sign up in any city. */
  open: boolean;
  openedAt?: string;
  lat: number;
  lng: number;
  districts: District[];
  /** Interested parents while the city isn't open. */
  waitlist: number;
}

export type ProviderCategory = 'venue' | 'cake' | 'catering' | 'animator' | 'photo' | 'decor';

export interface CategoryMeta {
  label: string;
  plural: string;
  icon: string;
  /** "rođendaonice" in "Rođendaonice na Limanu" */
  slug: string;
}

export const CATEGORY_META: Record<ProviderCategory, CategoryMeta> = {
  venue: {
    label: 'Rođendaonica',
    plural: 'Rođendaonice',
    icon: 'party-popper',
    slug: 'rodjendaonice',
  },
  cake: { label: 'Torte', plural: 'Torte', icon: 'cake', slug: 'torte' },
  catering: { label: 'Ketering', plural: 'Ketering', icon: 'utensils', slug: 'ketering' },
  animator: { label: 'Animatori', plural: 'Animatori', icon: 'drama', slug: 'animatori' },
  photo: { label: 'Fotografi', plural: 'Fotografi', icon: 'camera', slug: 'fotografi' },
  decor: { label: 'Dekoracija', plural: 'Dekoracija', icon: 'sparkles', slug: 'dekoracija' },
};

export interface Amenity {
  id: string;
  label: string;
  icon: string;
  /** Shown as a filter on search. */
  filter: boolean;
  /** Switched off by the admin: gone from the list for new profiles. */
  off?: boolean;
}

export type AgeGroup = 'toddler' | 'preschool' | 'school' | 'teen';

export const AGE_GROUPS: { id: AgeGroup; label: string; min: number; max: number }[] = [
  { id: 'toddler', label: 'Do 3 god.', min: 0, max: 3 },
  { id: 'preschool', label: '4–6 god.', min: 4, max: 6 },
  { id: 'school', label: '7–10 god.', min: 7, max: 10 },
  { id: 'teen', label: '11+ god.', min: 11, max: 99 },
];

// ── Providers ──────────────────────────────────────────────────────────────

export type PricingModel = 'perChild' | 'flat';

export interface PackageOption {
  id: string;
  name: string;
  pricing: PricingModel;
  /** Monday to Friday, or every day when there is no weekend price. */
  price: number;
  /** Saturday and Sunday, when it differs from `price`. */
  weekendPrice?: number;
  minKids: number;
  maxKids?: number;
  durationHours: number;
  includes: string[];
  popular?: boolean;
  /** Whole-package price: it covers this many children, each one more costs `extraKidPrice`. */
  includedKids?: number;
  extraKidPrice?: number;
  /** Per-child price: a discount for big groups, e.g. −10% from 30 children. */
  groupDiscount?: { fromKids: number; percent: number };
  /** The same package with a difference, e.g. "Sa pićem za odrasle" for 5.000 din more. */
  variants?: PackageVariant[];
  /** Parents pick one, e.g. diskoteka, svetleća krila or facepainting. */
  activities?: string[];
}

export interface PackageVariant {
  id: string;
  name: string;
  /** Added to the package price; can be negative. */
  surcharge: number;
}

export interface Extra {
  id: string;
  name: string;
  price: number;
  /** "2 kg", "1 sat" */
  note?: string;
}

/** Yes, yes for a fee, or no. */
export type FaqAnswer = 'yes' | 'fee' | 'no';

/**
 * What parents ask before they book, as fields the owner fills in once. Parking and smoking
 * come from the amenities and cancellation has its own section, so they are not repeated here.
 */
export interface VenueFaq {
  /** Their own cake. The fee is `Provider.outsideCakeFee`. */
  cake?: FaqAnswer;
  /** Their own drinks and food for the adults. */
  drinks?: FaqAnswer;
  drinksFee?: number;
  /** Only one party in the venue at a time, or several at once. */
  party?: 'private' | 'shared';
  allergies?: string;
  card?: boolean;
  /** What happens when more children come than the package or the venue takes. */
  overCapacity?: string;
  /** Their own animator or a mascot. */
  animator?: FaqAnswer;
  /** The owner's own questions. */
  extra?: { q: string; a: string }[];
}

export interface DepositPolicy {
  amount: number;
  /** Days after the owner accepts. */
  dueDays: number;
  /** Number of children can change until this many days before. */
  changeKidsDays: number;
  /** Remaining amount is paid on the day. */
  payOnDay: string;
}

export interface SlotTemplate {
  start: string; // "17:00"
  end: string;
}

/** 0 = Monday … 6 = Sunday. An empty list means closed that weekday. */
export type WeeklySchedule = SlotTemplate[][];

export type ProviderStatus = 'draft' | 'review' | 'returned' | 'published' | 'paused';

export interface ServiceInfo {
  /** Orders per day the shop accepts. */
  dailyCapacity: number;
  delivery: string;
  leadDays: number;
  priceFrom: number;
  priceUnit: string;
}

export interface GoogleRating {
  rating: number;
  count: number;
  /** The place on Google Maps. */
  url: string;
}

export interface Provider {
  id: string;
  slug: string;
  name: string;
  category: ProviderCategory;
  cityId: string;
  districtId: string;
  /** "Liman 2" */
  area: string;
  address: string;
  lat: number;
  lng: number;
  phone: string;
  ownerId?: string;
  status: ProviderStatus;
  sponsored: boolean;
  /**
   * Average of the last 12 months, shown everywhere and used for sorting. With fewer than
   * 5 reviews in that time it is the all-time average instead.
   */
  rating: number;
  reviewCount: number;
  /** All-time average, only when it differs from the 12-month one. */
  allTime?: { rating: number; count: number };
  /** The owner's Google Maps rating, refreshed daily. Shown apart from our own reviews. */
  google?: GoogleRating;
  tagline: string;
  photos: PhotoData[];
  /** Link to a 360° tour (Matterport, Kuula, Google or the owner's photographer). */
  tourUrl?: string;
  kidsCapacity: number;
  adultsCapacity: number;
  minAge: number;
  maxAge: number;
  amenityIds: string[];
  /** Extra highlight lines, e.g. "Dvorište · ograđeno, 120 m²". */
  facts: { icon: string; title: string; note: string }[];
  packages: PackageOption[];
  extras: Extra[];
  faq: VenueFaq;
  deposit: DepositPolicy;
  schedule: WeeklySchedule;
  /** Usual reply time in hours. */
  responseHours: number;
  /** 0–1, share of slots already taken offline in the seed. Owned providers get it as named blocks. */
  occupancy: number;
  service?: ServiceInfo;
  profileCompletion: number;
  createdAt: string;
  /** A new venue whose first step is not saved yet; it is dropped if the owner leaves. */
  unsaved?: { previousId: string };
  /** Admin: number of changes waiting for review. */
  pendingChanges?: number;
  transit?: string;
  parking?: string;
  /** Admin's note when the profile is returned for changes. */
  reviewComment?: string;
  /** Sections the admin flagged, e.g. ['Osnovno · Kratak opis']. */
  reviewIssues?: string[];
  submittedAt?: string;
  depositMode?: 'none' | 'fixed' | 'percent';
  depositPercent?: number;
  outsideCakeFee?: number;
  /** Name, description and photo changes waiting for the admin (or returned with a comment). */
  changes?: ProfileChange[];
  /** Sent again after the admin returned it. */
  resubmitted?: boolean;
  admin?: ProviderAdmin;
}

// ── Admin ──────────────────────────────────────────────────────────────────

export type ReviewSection = 'Osnovno' | 'Slike' | 'Kapacitet' | 'Paketi' | 'Pravila' | 'Kapara';

export const REVIEW_SECTIONS: ReviewSection[] = [
  'Osnovno',
  'Slike',
  'Kapacitet',
  'Paketi',
  'Pravila',
  'Kapara',
];

/** One field the owner changed on a published profile. */
export interface ProfileChange {
  section: ReviewSection;
  field: 'name' | 'tagline' | 'cover' | 'photos';
  /** "Opis", "Naslovna slika" */
  label: string;
  before?: string;
  after?: string;
  /** The new cover, or the photos added. */
  photos?: PhotoData[];
  /** "mutna", shown under the old photo. */
  beforeNote?: string;
}

/** A package field a past version can be restored to. */
export interface PackageRestore {
  packageId: string;
  price?: number;
  weekendPrice?: number;
  minKids?: number;
  maxKids?: number;
  includes?: string[];
}

export interface ProfileVersion {
  id: string;
  at: string;
  by: string;
  role: 'owner' | 'admin';
  /** "Opis, naslovna slika" */
  summary: string;
  outcome: 'waiting' | 'returned' | 'published';
  /** The admin's comment when it was returned. */
  comment?: string;
  rows?: { field: string; before: string; after: string }[];
  /** "Vrati ovu verziju" puts these values back. */
  restore?: PackageRestore[];
}

export type InviteChannel = 'viber' | 'sms' | 'email';

export interface InviteEvent {
  at: string;
  kind: 'sent' | 'opened' | 'expired' | 'claimed';
  via?: InviteChannel;
  to?: string;
  /** Sent, but the link was never opened. */
  unopened?: boolean;
}

/** What only the portal team sees about a provider. */
export interface ProviderAdmin {
  /** The owner's first name and contact, known before they claim the profile. */
  ownerName?: string;
  ownerPhone?: string;
  ownerEmail?: string;
  claim: 'claimed' | 'opened' | 'invited' | 'none';
  /** The admin made the profile on the owner's behalf. */
  createdByAdmin?: string;
  lastActiveAt?: string;
  invites: InviteEvent[];
  history: ProfileVersion[];
  hidden?: { reason: string; at: string };
  blocked?: { reason: string; at: string };
}

export type ProspectStatus = 'todo' | 'visited' | 'interested' | 'declined';

/** The admin's own list of places to call; providers never see it. */
export interface Prospect {
  id: string;
  name: string;
  category: ProviderCategory;
  contact: string;
  /** Owner's first name, when known. */
  person?: string;
  phone?: string;
  districtId: string;
  status: ProspectStatus;
  note?: string;
  nextStep?: string;
  /** The profile made from this entry. */
  providerId?: string;
}

export interface PromoCode {
  code: string;
  /** "−10% na 1 fakturu" */
  text: string;
  until?: string;
  used: number;
  limit?: number;
}

/** "subota posle podne · 30+ dece · Petrovaradin", searched 7 times with nothing found. */
export interface SearchMiss {
  text: string;
  count: number;
}

// ── Calendar ───────────────────────────────────────────────────────────────

export type BlockKind = 'booked' | 'closed';

/** A slot the owner marked by hand (booked by phone, or closed). No slot = the whole day. */
export interface CalendarBlock {
  id: string;
  providerId: string;
  date: string;
  start?: string;
  kind: BlockKind;
  note?: string;
}

// ── Offers ─────────────────────────────────────────────────────────────────

/** Last minute: chosen open slots in the next 7 days. Special: a package, or weekdays and times. */
export type OfferKind = 'lastMinute' | 'special';

export interface OfferBenefit {
  /** Percent off the package, or a fixed amount off the total. */
  type: 'percent' | 'amount';
  value: number;
  /** Special offers only: an extra the parent gets for free. */
  freeExtraId?: string;
}

export interface OfferSlot {
  date: string;
  start: string;
}

/** A provider's offer. Pro plans only; at most 3 active special offers per venue. */
export interface Offer {
  id: string;
  providerId: string;
  kind: OfferKind;
  /** "Radnim danima posle podne". Last-minute offers are just "Last minute". */
  title: string;
  benefit: OfferBenefit;
  /** Last minute: the slots it covers. Each one drops out when it starts or is taken. */
  slots?: OfferSlot[];
  /** Special: valid from–to (inclusive). */
  from?: string;
  to?: string;
  /** Special: either one package… */
  packageId?: string;
  /** …or these weekdays (0 = Monday) and slot start times (empty = all times). */
  weekdays?: number[];
  times?: string[];
  createdAt: string;
  endedAt?: string;
  endedBy?: 'owner' | 'admin';
  /** The admin's reason for removing it. */
  endReason?: string;
}

/** The offer as it was when the inquiry was sent. Changing or ending the offer never touches it. */
export interface OfferSnapshot {
  offerId: string;
  kind: OfferKind;
  title: string;
  /** "−20%", "−3.000 din + poklon" */
  label: string;
  /** What the parent saves, the free extra included. */
  saving: number;
  /** The total without the offer. */
  regularTotal: number;
  /** Percent offers: a later change of the number of children keeps the discount. */
  percent?: number;
  /** "Dekoracija balonima", given for free. */
  freeExtra?: string;
}

// ── Inquiries ──────────────────────────────────────────────────────────────

export interface InquiryEvent {
  at: string;
  text: string;
  actor: 'parent' | 'provider' | 'system';
}

export interface InquiryMessage {
  at: string;
  from: 'parent' | 'provider';
  text: string;
}

export interface ChangeProposal {
  kids?: number;
  kidsPortions?: number;
  adultPortions?: number;
  total: number;
  note: string;
  by: string;
  at: string;
}

export interface ChangeRequest {
  kidsFrom: number;
  kidsTo: number;
  priceDelta: number;
  requestedAt: string;
  status: 'pending' | 'accepted' | 'declined';
  /** Catering portions and cake weight asked for. */
  kidsPortionsTo?: number;
  adultPortionsTo?: number;
  kgTo?: number;
  totalTo?: number;
  answeredAt?: string;
  /** Why the provider said no (the parent sees it). */
  reason?: string;
  /** "Možemo smanjiti porcije za odrasle na 14" */
  proposal?: ChangeProposal;
  /** Same price, the provider was only told the new number. */
  noticeOnly?: boolean;
  /** The parent took the proposal or kept the old order. */
  closed?: boolean;
}

/** One photo from the party, shared with the parent only. */
export interface PartyPhoto {
  id: string;
  label: string;
  url: string;
}

/** Party photos stay this many days after they are shared, then they are deleted. */
export const PHOTO_KEEP_DAYS = 7;

export interface Inquiry {
  id: string;
  /** Tracking link token, /pracenje/:token */
  token: string;
  providerId: string;
  packageId: string;
  /** A package variant the parent chose. */
  variantId?: string;
  /** The activity the parent picked, when the package offers a choice. */
  activity?: string;
  extraIds: string[];
  date: string;
  start: string;
  end: string;
  kids: number;
  childName: string;
  childAge: number;
  /** The child's birthday, when the parent gave it. For reminders only; the provider never sees it. */
  birthday?: string;
  parentName: string;
  parentPhone: string;
  message?: string;
  status: InquiryStatus;
  createdAt: string;
  respondBy: string;
  seenAt?: string;
  acceptedAt?: string;
  depositDueAt?: string;
  depositPaidAt?: string;
  paidInFullAt?: string;
  cancelledAt?: string;
  declineReason?: string;
  total: number;
  deposit: number;
  /** The offer the price was sent with, frozen. */
  offer?: OfferSnapshot;
  history: InquiryEvent[];
  messages: InquiryMessage[];
  changeRequest?: ChangeRequest;
  reviewed?: boolean;
  /** Photos the venue shared after the party. Deleted PHOTO_KEEP_DAYS after `photosSharedAt`. */
  photos?: PartyPhoto[];
  photosSharedAt?: string;
  /** Sent together with other providers from a party plan. */
  planId?: string;
  /** Catering portions and cake weight, for inquiries from a plan. */
  kidsPortions?: number;
  adultPortions?: number;
  kg?: number;
}

// ── People ─────────────────────────────────────────────────────────────────

export interface Owner {
  id: string;
  name: string;
  fullName: string;
  phone: string;
  email: string;
  providerIds: string[];
}

export interface Review {
  id: string;
  providerId: string;
  author: string;
  date: string;
  kids: number;
  childAge: number;
  rating: number;
  text: string;
  /** "Čisto", "Deca su uživala" … */
  tags?: string[];
  /** The party the review came from (always booked through Slavljenik.rs). */
  inquiryId?: string;
  reply?: string;
  /** Who answered: "Loompa Land". */
  replyBy?: string;
  status: 'published' | 'pending' | 'hidden';
  /** Why the admin turned it down. */
  rejectReason?: string;
}

// ── Invitations ────────────────────────────────────────────────────────────

export type InvitationTheme = 'balloons' | 'space' | 'jungle' | 'confetti';
export type RsvpAnswer = 'yes' | 'no';

/** One invited child: they come or they don't. `name` is the child's name. */
export interface Rsvp {
  id: string;
  name: string;
  answer: RsvpAnswer;
  note?: string;
  at: string;
}

/** A digital invitation for one party, shared as a link in the kindergarten's Viber group. */
export interface Invitation {
  id: string;
  /** Guest link, /p/:code */
  code: string;
  inquiryId: string;
  theme: InvitationTheme;
  childName: string;
  age: number;
  message: string;
  rsvpBy: string;
  /** How many families were invited, only to count who hasn't answered. */
  families?: number;
  createdAt: string;
  sentAt?: string;
  rsvps: Rsvp[];
}

// ── Parent account ─────────────────────────────────────────────────────────

/** Only a first name and a day of birth: for the reminder and the age filter. */
export interface ChildProfile {
  id: string;
  name: string;
  /** "2020-11-08": the first birthday we know of, for the day and the age. */
  born: string;
}

export interface ParentAccount {
  name: string;
  email: string;
  via: 'google' | 'email';
  kids: ChildProfile[];
  /** Email two months before each child's birthday. */
  reminders: boolean;
  news: boolean;
  createdAt: string;
}

// ── Subscription ───────────────────────────────────────────────────────────

export type PlanId = 'free' | 'trial' | 'pro-monthly' | 'pro-yearly';

export interface Invoice {
  id: string;
  number: string;
  date: string;
  amount: number;
  status: 'paid' | 'open' | 'overdue';
  plan: PlanId;
  period: string;
  paidOn?: string;
  method?: 'transfer';
  /** Pay by; renewal invoices are due when the period ends (`until`). */
  due?: string;
}

export interface Subscription {
  ownerId: string;
  /** The profile the subscription is listed under in the admin. */
  providerId?: string;
  plan: PlanId;
  /** Unpaid invoice past its due date: the profile drops to the free plan in 7 days. */
  overdue?: boolean;
  /** Paid until / trial ends. */
  until: string;
  invoices: Invoice[];
}

// ── Session ────────────────────────────────────────────────────────────────

export type DemoRole = 'parent' | 'owner' | 'admin';

export interface Session {
  role: DemoRole;
  ownerId: string;
  /** The provider the owner is looking at in the panel. */
  activeProviderId: string;
  ownerSignedIn: boolean;
  /** The parent proved this phone with an SMS code (for Moje proslave). */
  parentPhone?: string;
  favorites: string[];
  /** The party plan being put together. */
  planId?: string;
}
