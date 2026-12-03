import { inject, LOCALE_ID, Pipe, PipeTransform } from '@angular/core';
import { formatDin } from './format';
import { toAppLocale } from './locale';

@Pipe({ name: 'din' })
export class DinPipe implements PipeTransform {
  private readonly locale = toAppLocale(inject(LOCALE_ID));

  transform(amount: number | null | undefined): string {
    return amount == null ? '' : formatDin(amount, this.locale);
  }
}
