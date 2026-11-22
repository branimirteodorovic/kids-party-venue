import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import { Chip } from '../../../shared/ui/chip/chip';
import { Router, RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { DemoStore } from '../../../demo/demo-store';
import { SessionService } from '../../../core/session';
import { InquiriesApi } from '../../../core/api/inquiries-api';
import { SearchState } from '../search/search-state';
import { Inquiry, PackageOption } from '../../../core/models';
import { packageOf, packagePrice, surchargeLabel, quote } from '../../../core/domain/pricing';
import { quoteWithOffers } from '../../../core/domain/offers';
import { OffersApi } from '../../../core/api/offers-api';
import { OfferBadge } from '../../../shared/ui/badge/badge';
import { freeSlots, slotsFor } from '../../../core/domain/availability';
import { Icon } from '../../../shared/ui/icon/icon';
import { Counter } from '../../../shared/ui/form/counter';
import { Field } from '../../../shared/ui/form/field';
import { Input } from '../../../shared/ui/form/input';
import { PhoneInput, isValidPhone } from '../../../shared/ui/form/phone-input';
import { OtpInput, OtpState } from '../../../shared/ui/form/otp-input';
import { Checkbox } from '../../../shared/ui/form/checkbox';
import { RadioCardOption, RadioCards } from '../../../shared/ui/form/radio-cards';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Steps } from '../../../shared/ui/feedback/steps';
import { Photo } from '../../../shared/ui/media/photo';
import { Illustration } from '../../../shared/ui/feedback/illustration';
import { Banner } from '../../../shared/ui/feedback/banner';
import { formatDin, formatTimeRange } from '../../../shared/util/format';
import {
  addDays,
  formatDayLong,
  formatShort,
  formatUntilOpen,
  formatWeekdayDayMonth,
  isWeekend,
} from '../../../shared/util/dates';

type Step = 0 | 1 | 2 | 3;

const STEPS = [{ label: 'Proslava' }, { label: 'Kontakt' }, { label: 'Potvrda broja' }];

/** /upit/:slug — 3 steps without an account: the party, contact + terms, SMS code. */
import { AccountOffer } from '../account/account-offer';
@Component({
  selector: 'app-inquiry-flow',
  imports: [
    RouterLink,
    NgTemplateOutlet,
    Chip,
    AccountOffer,
    Icon,
    Counter,
    Field,
    Input,
    PhoneInput,
    OtpInput,
    Checkbox,
    RadioCards,
    Sheet,
    Steps,
    Photo,
    Illustration,
    Banner,
    OfferBadge,
  ],
  templateUrl: './inquiry-flow.html',
})
export class InquiryFlow implements OnDestroy {
  readonly slug = input.required<string>();
  readonly datum = input.required<string>();
  readonly termin = input.required<string>();
  readonly paket = input<string>();
  readonly deca = input<string>();
  readonly odrasli = input<string>();
  readonly dodaci = input<string>();

  private readonly store = inject(DemoStore);
  private readonly session = inject(SessionService);
  private readonly api = inject(InquiriesApi);
  private readonly offers = inject(OffersApi);
  private readonly router = inject(Router);
  private readonly search = inject(SearchState);

  protected readonly steps = STEPS;
  protected readonly step = signal<Step>(0);
  protected readonly packageOpen = signal(false);

  protected readonly provider = computed(() =>
    this.store.providers().find((p) => p.slug === this.slug()),
  );

  // Step 1
  protected readonly date = linkedSignal(() => this.datum());
  protected readonly start = linkedSignal(() => this.termin());
  protected readonly packageId = linkedSignal(
    () => this.paket() ?? this.provider()?.packages.find((p) => p.popular)?.id ?? '',
  );
  /** Both start over when the package changes. */
  protected readonly variantId = linkedSignal<string, string | undefined>({
    source: this.packageId,
    computation: () => undefined,
  });
  protected readonly activity = linkedSignal<string, string | undefined>({
    source: this.packageId,
    computation: () => undefined,
  });
  protected readonly kids = linkedSignal(() => Number(this.deca()) || 15);
  protected readonly adults = linkedSignal(() => Number(this.odrasli() ?? 10));
  protected readonly extraIds = linkedSignal(() =>
    (this.dodaci() ?? '').split(',').filter(Boolean),
  );
  protected readonly childAge = signal<number | undefined>(undefined);
  protected readonly childName = signal('');
  /** From the search, if it belongs to this party: on or up to two weeks before it. */
  private readonly birthday = computed(() => {
    const b = this.search.criteria().birthday;
    return b && b <= this.date() && b >= addDays(this.date(), -14) ? b : undefined;
  });
  protected readonly message = signal('');
  protected readonly ageError = signal(false);

  // Step 2
  protected readonly parentName = signal('');
  protected readonly phone = signal(this.session.session().parentPhone ?? '');
  protected readonly email = signal('');
  protected readonly viber = signal(true);
  protected readonly contactTried = signal(false);

  // Step 3
  protected readonly code = signal('');
  protected readonly codeState = signal<OtpState>('idle');
  protected readonly attempts = signal(3);
  protected readonly resendIn = signal(45);
  protected readonly sending = signal(false);
  protected readonly taken = signal(false);
  private timer?: ReturnType<typeof setInterval>;
  private readonly otp = viewChild(OtpInput);

  protected readonly sent = signal<Inquiry | undefined>(undefined);

  protected readonly slot = computed(() => {
    const p = this.provider();
    return p
      ? slotsFor(p, this.date(), this.store.availability()).find((s) => s.start === this.start())
      : undefined;
  });
  protected readonly pkg = computed(() =>
    this.provider() ? packageOf(this.provider()!, this.packageId()) : undefined,
  );
  /** Same price as on the profile: the best live offer for this slot. Frozen when sent. */
  protected readonly quote = computed(() =>
    this.provider()
      ? quoteWithOffers(
          this.provider()!,
          this.packageId(),
          this.kids(),
          this.adults(),
          this.extraIds(),
          this.offers.liveFor(this.provider()!.id),
          this.date(),
          this.start(),
          this.variantId(),
        )
      : undefined,
  );
  protected surcharge = surchargeLabel;

  protected dayPrice(pk: PackageOption) {
    return packagePrice(pk, this.date());
  }

  /** The price lines without an offer: package, children over the package, group discount, variant. */
  protected readonly baseLines = computed(() => {
    const p = this.provider();
    return p
      ? quote(
          p,
          this.packageId(),
          this.kids(),
          this.adults(),
          this.extraIds(),
          this.date(),
          this.variantId(),
        ).lines
      : [];
  });

  protected readonly packageOptions = computed<RadioCardOption[]>(
    () =>
      this.provider()?.packages.map((pk) => ({
        value: pk.id,
        title: pk.name,
        description: pk.includes.slice(0, 3).join(', '),
        price: formatDin(packagePrice(pk, this.date())),
        priceNote:
          (pk.pricing === 'perChild' ? 'po detetu' : 'paket') +
          (pk.weekendPrice && this.date()
            ? isWeekend(this.date())
              ? ' · vikend'
              : ' · radni dan'
            : ''),
        selectedNote: pk.popular ? 'najčešći izbor' : undefined,
      })) ?? [],
  );
  protected readonly terms = computed(() => {
    const p = this.provider();
    if (!p) return undefined;
    return {
      deposit: p.deposit.amount,
      dueDays: p.deposit.dueDays,
      freeCancel: formatUntilOpen(addDays(this.date(), -p.deposit.freeCancelDays)),
      changeKids: formatUntilOpen(addDays(this.date(), -p.deposit.changeKidsDays)),
      minKids: this.pkg()?.pricing === 'perChild' ? this.pkg()!.minKids : undefined,
    };
  });
  protected readonly phoneValid = computed(() => isValidPhone(this.phone()));
  protected readonly phoneError = computed(() =>
    this.contactTried() && !this.phoneValid()
      ? 'Broj je prekratak. Upišite ga bez nule na početku, npr. 64 123 4567.'
      : null,
  );
  protected readonly nameError = computed(() =>
    this.contactTried() && !this.parentName().trim()
      ? 'Upišite ime da bi rođendaonica znala kome odgovara.'
      : null,
  );
  protected readonly digitsLeft = computed(() => 6 - this.code().replace(/\D/g, '').length);
  protected readonly alternatives = computed(() => {
    const p = this.provider();
    return p
      ? freeSlots(p, this.date(), this.store.availability()).filter((s) => s.start !== this.start())
      : [];
  });

  protected din = formatDin;
  protected range = formatTimeRange;
  protected long = formatDayLong;
  protected short = formatShort;
  protected weekdayDate = formatWeekdayDayMonth;
  protected readonly ages = Array.from({ length: 12 }, (_, i) => i + 1);

  ngOnDestroy() {
    clearInterval(this.timer);
  }

  protected next() {
    if (this.step() === 0) {
      if (!this.childAge()) {
        this.ageError.set(true);
        return;
      }
      this.step.set(1);
    } else if (this.step() === 1) {
      this.contactTried.set(true);
      if (!this.parentName().trim() || !this.phoneValid()) return;
      this.step.set(2);
      this.startResendTimer();
      setTimeout(() => this.otp()?.focus(), 50);
    }
    window.scrollTo({ top: 0 });
  }

  protected back() {
    if (this.step() > 0 && this.step() < 3) {
      this.step.set((this.step() - 1) as Step);
    }
  }

  protected goTo(i: number) {
    if (i < this.step()) this.step.set(i as Step);
  }

  protected close() {
    this.router.navigate(['/prostor', this.slug()], {
      queryParams: { datum: this.date(), termin: this.start() },
    });
  }

  protected toggleExtra(id: string) {
    this.extraIds.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  }

  protected resend() {
    this.code.set('');
    this.codeState.set('idle');
    this.startResendTimer();
    this.otp()?.clear();
  }

  protected clearCode() {
    this.codeState.set('idle');
    this.otp()?.clear();
  }

  protected async verify(code: string) {
    if (this.sending()) return;
    if (code === '000000') {
      this.codeState.set('error');
      this.attempts.update((n) => Math.max(0, n - 1));
      return;
    }
    this.codeState.set('success');
    await this.submit();
  }

  protected async submit() {
    const p = this.provider();
    if (!p) return;
    this.sending.set(true);
    const result = await this.api.create({
      providerId: p.id,
      date: this.date(),
      start: this.start(),
      packageId: this.packageId(),
      variantId: this.variantId(),
      activity: this.activity(),
      extraIds: this.extraIds(),
      kids: this.kids(),
      adults: this.adults(),
      childName: this.childName().trim() || 'Slavljenik',
      childAge: this.childAge() ?? 6,
      birthday: this.birthday(),
      parentName: this.parentName().trim(),
      parentPhone: this.phone(),
      email: this.email() || undefined,
      message: this.message().trim() || undefined,
    });
    this.sending.set(false);
    if (result.ok) {
      this.sent.set(result.inquiry);
      this.step.set(3);
      clearInterval(this.timer);
      window.scrollTo({ top: 0 });
    } else {
      this.taken.set(true);
    }
  }

  protected pickAlternative(start: string) {
    this.start.set(start);
    this.taken.set(false);
    this.submit();
  }

  private startResendTimer() {
    clearInterval(this.timer);
    this.resendIn.set(45);
    this.timer = setInterval(() => {
      this.resendIn.update((n) => Math.max(0, n - 1));
      if (this.resendIn() === 0) clearInterval(this.timer);
    }, 1000);
  }

  protected countdown() {
    const s = this.resendIn();
    return `0:${String(s).padStart(2, '0')}`;
  }
}
