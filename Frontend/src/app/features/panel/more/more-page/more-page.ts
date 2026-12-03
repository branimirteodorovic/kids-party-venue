import { Component } from '@angular/core';
import { LanguageSwitcher } from '../../../../core/i18n/language-switcher/language-switcher';

@Component({
  imports: [LanguageSwitcher],
  selector: 'app-more-page',
  styleUrl: './more-page.css',
  templateUrl: './more-page.html',
})
export class MorePage {}
