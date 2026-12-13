import { Component } from '@angular/core';
import { ButtonLink } from '../../../../shared/ui/button/button-link';
import { RouterLink } from '@angular/router';

@Component({
  imports: [ButtonLink, RouterLink],
  selector: 'app-home-page',
  styleUrl: './home-page.css',
  templateUrl: './home-page.html',
})
export class HomePage {
  protected readonly steps = [
    {
      title: $localize`:@@home.step1Title:Izaberite datum`,
      text: $localize`:@@home.step1Text:I koliko dece dolazi.`,
    },
    {
      title: $localize`:@@home.step2Title:Pogledajte slobodne termine i cene`,
      text: $localize`:@@home.step2Text:Samo rođendaonice koje su tog dana slobodne.`,
    },
    {
      title: $localize`:@@home.step3Title:Pošaljite upit`,
      text: $localize`:@@home.step3Text:Bez naloga i bez pozivanja: samo broj telefona i SMS kod.`,
    },
  ];
}
