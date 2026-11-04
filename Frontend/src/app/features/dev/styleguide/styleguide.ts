import { Component, computed, inject, signal } from '@angular/core';
import { Logo, LogoMark } from '../../../shared/ui/logo/logo';
import { Icon } from '../../../shared/ui/icon/icon';
import { Button, ButtonSize, ButtonVariant, IconButton } from '../../../shared/ui/button/button';
import { Badge, SponsoredLabel } from '../../../shared/ui/badge/badge';
import { INQUIRY_STATUS_META, InquiryStatus } from '../../../shared/domain/inquiry-status';
import { InquiryStatusBadge } from '../../../shared/domain/inquiry-status-badge/inquiry-status-badge';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { Field } from '../../../shared/ui/form/field';
import { Input } from '../../../shared/ui/form/input';
import { PhoneInput } from '../../../shared/ui/form/phone-input';
import { OtpInput, OtpState } from '../../../shared/ui/form/otp-input';
import { Counter } from '../../../shared/ui/form/counter';
import { Toggle } from '../../../shared/ui/form/toggle';
import { Checkbox } from '../../../shared/ui/form/checkbox';
import { RadioCardOption, RadioCards } from '../../../shared/ui/form/radio-cards';
import { Select, SelectOption } from '../../../shared/ui/form/select';
import { MonthCalendar, DayAvailability } from '../../../shared/ui/form/month-calendar';
import { SlotOption, SlotPicker } from '../../../shared/ui/form/slot-picker';
import { Chip, RemovableChip } from '../../../shared/ui/chip/chip';
import { Progress } from '../../../shared/ui/feedback/progress';
import { Steps, StepsCompact } from '../../../shared/ui/feedback/steps';
import { Banner } from '../../../shared/ui/feedback/banner';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { ConfirmDialog, Sheet } from '../../../shared/ui/feedback/sheet';
import {
  Price,
  PriceSummary,
  Rating,
  RatingInput,
  Skeleton,
} from '../../../shared/ui/feedback/display';
import { SuccessPanel } from '../../../shared/ui/feedback/success-panel';
import { Photo, PhotoData } from '../../../shared/ui/media/photo';
import { Gallery } from '../../../shared/ui/media/gallery';
import { MapMarker, VenueMap } from '../../../shared/ui/media/venue-map';
import { addDays, formatShort, nextWeekday, todayIso } from '../../../shared/util/dates';

/** Every shared component in every state, as in the design's three component sheets. */
@Component({
  imports: [
    Logo,
    LogoMark,
    Icon,
    Button,
    IconButton,
    Badge,
    SponsoredLabel,
    InquiryStatusBadge,
    EmptyState,
    Field,
    Input,
    PhoneInput,
    OtpInput,
    Counter,
    Toggle,
    Checkbox,
    RadioCards,
    Select,
    MonthCalendar,
    SlotPicker,
    Chip,
    RemovableChip,
    Progress,
    Steps,
    StepsCompact,
    Banner,
    Sheet,
    ConfirmDialog,
    Price,
    PriceSummary,
    Rating,
    RatingInput,
    Skeleton,
    SuccessPanel,
    Photo,
    Gallery,
    VenueMap,
  ],
  selector: 'app-styleguide',
  templateUrl: './styleguide.html',
})
export class Styleguide {
  private readonly toast = inject(ToastService);

  protected readonly swatches = [
    { name: 'page', className: 'bg-page' },
    { name: 'surface-muted', className: 'bg-surface-muted' },
    { name: 'surface-sunken', className: 'bg-surface-sunken' },
    { name: 'ink', className: 'bg-ink' },
    { name: 'primary-50', className: 'bg-primary-50' },
    { name: 'primary-100', className: 'bg-primary-100' },
    { name: 'primary-200', className: 'bg-primary-200' },
    { name: 'primary-600', className: 'bg-primary-600' },
    { name: 'primary-800', className: 'bg-primary-800' },
    { name: 'accent-100', className: 'bg-accent-100' },
    { name: 'accent-500', className: 'bg-accent-500' },
    { name: 'accent-800', className: 'bg-accent-800' },
    { name: 'success-fg', className: 'bg-success-fg' },
    { name: 'warning-icon', className: 'bg-warning-icon' },
    { name: 'danger-fg', className: 'bg-danger-fg' },
    { name: 'info-fg', className: 'bg-info-fg' },
    { name: 'paid-fg', className: 'bg-paid-fg' },
    { name: 'refunded-fg', className: 'bg-refunded-fg' },
  ];

  protected readonly typeStyles = [
    {
      token: 'display',
      size: '32/40 → 44/52',
      className: 'font-heading text-display font-extrabold desktop:text-display-lg',
    },
    {
      token: 'h1',
      size: '28/36 → 34/42',
      className: 'font-heading text-h1 font-extrabold desktop:text-h1-lg',
    },
    {
      token: 'h2',
      size: '24/32 → 26/34',
      className: 'font-heading text-h2 font-extrabold desktop:text-h2-lg',
    },
    { token: 'h3', size: '20/28', className: 'font-heading text-h3 font-bold' },
    { token: 'body-lg', size: '18/28', className: 'text-body-lg' },
    { token: 'body', size: '16/24', className: 'text-body' },
    { token: 'label', size: '16/20', className: 'text-label font-semibold' },
    {
      token: 'price',
      size: '22/28',
      className: 'font-heading text-price font-extrabold tabular-nums',
    },
    { token: 'caption', size: '14/20', className: 'text-caption' },
  ];

  protected readonly buttonVariants: ButtonVariant[] = [
    'primary',
    'secondary',
    'text',
    'quiet',
    'danger',
    'danger-outline',
  ];
  protected readonly buttonSizes: ButtonSize[] = ['md', 'lg'];
  protected readonly statuses = Object.keys(INQUIRY_STATUS_META) as InquiryStatus[];

  // Fields
  protected readonly childName = signal('Mia');
  protected readonly phone = signal('');
  protected readonly phoneError = computed(() => {
    const digits = this.phone().replace(/\D/g, '');
    return digits.length > 0 && digits.length < 8
      ? 'Broj je prekratak. Upišite ga bez nule na početku, npr. 64 123 4567.'
      : null;
  });
  protected readonly otp = signal('');
  protected readonly otpState = signal<OtpState>('idle');
  protected onOtp(code: string) {
    this.otpState.set(code === '000000' ? 'error' : 'success');
  }

  protected readonly kids = signal(15);
  protected readonly adults = signal(0);
  protected readonly acceptSaturday = signal(true);
  protected readonly acceptSunday = signal(false);
  protected readonly sms = signal(true);
  protected readonly cake = signal(false);
  protected readonly animator = signal(true);
  protected readonly terms = signal(false);

  protected readonly packageOptions: RadioCardOption[] = [
    {
      value: 'osnovni',
      title: 'Osnovni',
      description: '2 sata, sokovi i grickalice',
      price: '1.200 din',
      priceNote: 'po detetu',
    },
    {
      value: 'animator',
      title: 'Sa animatorom',
      description: '2,5 sata, animator, pica i sokovi',
      price: '1.800 din',
      priceNote: 'po detetu',
      selectedNote: 'najčešći izbor',
    },
    {
      value: 'sve',
      title: 'Sve uključeno',
      description: '3 sata, animator, torta, fotograf',
      price: '2.600 din',
      priceNote: 'po detetu',
    },
    {
      value: 'noc',
      title: 'Noćna žurka',
      price: '3.000 din',
      disabled: true,
      disabledNote: 'Nije dostupno subotom',
    },
  ];
  protected readonly pkg = signal('animator');

  protected readonly districtOptions: SelectOption[] = [
    { value: '', label: 'Svi kvartovi' },
    { value: 'centar', label: 'Centar' },
    { value: 'liman', label: 'Liman' },
    { value: 'novo-naselje', label: 'Novo Naselje' },
    { value: 'detelinara', label: 'Detelinara' },
    { value: 'grbavica', label: 'Grbavica' },
  ];
  protected readonly district = signal('');

  // Date and slots
  protected readonly saturday = nextWeekday(todayIso(), 5, false);
  protected readonly date = signal<string | undefined>(this.saturday);
  protected readonly availability: Record<string, DayAvailability> = Object.fromEntries(
    Array.from({ length: 45 }, (_, i) => {
      const d = addDays(todayIso(), i);
      const a: DayAvailability = i % 7 === 3 ? 'full' : i % 3 === 0 ? 'free' : 'free';
      return [d, a];
    }),
  );
  protected readonly quickDates = [this.saturday, addDays(this.saturday, 7)];
  protected readonly formatShort = formatShort;
  protected readonly slots: SlotOption[] = [
    { id: 'a', start: '10:00', end: '12:00', state: 'free' },
    { id: 'b', start: '13:00', end: '15:00', state: 'booked' },
    { id: 'c', start: '17:00', end: '19:00', state: 'free' },
    { id: 'd', start: '20:00', end: '22:00', state: 'pending' },
  ];
  protected readonly slot = signal<string | undefined>('c');

  // Chips
  protected readonly chips = signal<string[]>(['Dvorište', 'Liman']);
  protected readonly chipNames = ['Dvorište', 'Liman', 'Parking', 'Do 3 god.', 'Animator'];
  protected toggleChip(name: string) {
    this.chips.update((list) =>
      list.includes(name) ? list.filter((c) => c !== name) : [...list, name],
    );
  }

  // Steps
  protected readonly steps = [
    { label: 'Termin', summary: 'sub, 14.11. · 17:00' },
    { label: 'Vaši podaci' },
    { label: 'Potvrda' },
  ];
  protected readonly step = signal(1);

  // Dialogs and toasts
  protected readonly sheetOpen = signal(false);
  protected readonly bottomOpen = signal(false);
  protected readonly confirmOpen = signal(false);
  protected showToast(withUndo: boolean) {
    if (withUndo) {
      this.toast.show('Upit je odbijen. Roditelj je obavešten.', {
        undo: () => this.toast.show('Vraćeno.'),
      });
    } else {
      this.toast.show('Sačuvano');
    }
  }
  protected showWarning() {
    this.toast.show('Nema interneta. Sačuvaćemo kad se veza vrati.', { tone: 'warning' });
  }

  protected readonly rating = signal(4);
  protected readonly progress = signal(70);

  protected readonly photos: PhotoData[] = [
    { label: 'Glavna sala', tone: 'primary' },
    { label: 'Dvorište', tone: 'accent' },
    { label: 'Trampolina', tone: 'paid' },
    { label: 'Sto za torte', tone: 'sunken' },
    { label: 'Kafić', tone: 'lavender' },
    { label: 'Lavirint', tone: 'info' },
  ];

  protected readonly markers: MapMarker[] = [
    { id: '1', lat: 45.2433, lng: 19.8468, label: '1.200 din', state: 'free' },
    { id: '2', lat: 45.2381, lng: 19.8392, label: '18.000 din', state: 'free' },
    { id: '3', lat: 45.2474, lng: 19.8418, label: '1.000 din', state: 'free' },
    { id: '4', lat: 45.2402, lng: 19.8481, label: '1.300 din', state: 'full' },
  ];
  protected readonly selectedMarker = signal<string | undefined>('1');
}
