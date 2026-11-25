import { DOCUMENT } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toaster } from './shared/ui/feedback/toast';
import { DemoSwitcher } from './demo/demo-switcher';

@Component({
  imports: [RouterOutlet, Toaster, DemoSwitcher],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
  host: { '(document:click)': 'scrollToInPageAnchor($event)' },
})
export class App {
  private readonly document = inject(DOCUMENT);

  /**
   * With `<base href="/">` a plain `href="#id"` resolves to `/#id` and leaves the page,
   * so in-page anchors scroll to their target here instead.
   */
  protected scrollToInPageAnchor(event: MouseEvent): void {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    const link = (event.target as Element | null)?.closest('a[href^="#"]');
    const id = link?.getAttribute('href')?.slice(1);
    if (!id) return;

    const target = this.document.getElementById(decodeURIComponent(id));
    if (!target) return;

    event.preventDefault();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
