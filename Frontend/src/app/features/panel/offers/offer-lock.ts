import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../../shared/ui/icon/icon';

/** Offers on the free plan: what they do, and the way to the Pro plan. */
@Component({
  selector: 'app-offer-lock',
  imports: [RouterLink, Icon],
  template: `
    <span class="flex size-12 items-center justify-center rounded-full bg-accent-50 text-accent-700"
      ><app-icon name="lock" [size]="22"
    /></span>
    <strong class="text-body-lg">{{ heading() }}</strong>
    <p class="text-text-secondary"><ng-content /></p>
    <a
      routerLink="/panel/pretplata"
      class="flex h-14 w-full items-center justify-center rounded-[14px] bg-primary-600 text-button font-bold text-white no-underline hover:bg-primary-700 hover:text-white tablet:w-auto tablet:px-6"
      >Pogledaj Pro plan</a
    >
  `,
  host: { class: 'flex flex-col items-start gap-3' },
})
export class OfferLock {
  readonly heading = input('Ponude su deo Pro plana');
}
