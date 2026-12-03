import { booleanAttribute, Component, inject, input, LOCALE_ID } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { LANGUAGES } from '../languages';
import { toAppLocale } from '../../../shared/util/locale';
import { filter, map } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { Icon } from '../../../shared/ui/icon/icon';

@Component({
  imports: [Icon],
  selector: 'app-language-switcher',
  templateUrl: './language-switcher.html',
})
export class LanguageSwitcher {
  private readonly router = inject(Router);
  protected readonly languages = LANGUAGES;
  protected readonly current = toAppLocale(inject(LOCALE_ID));
  readonly compact = input(false, { transform: booleanAttribute });
  protected readonly currentLanguageName = this.languages.find((l) => l.locale === this.current)!
    .name;

  protected readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );
}
