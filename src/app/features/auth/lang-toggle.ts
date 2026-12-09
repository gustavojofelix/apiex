import { Component, inject } from '@angular/core';
import { I18n, TranslatePipe } from '../../core/i18n/i18n';

/** Language switch for the public pages, on a dark background. */
@Component({
  selector: 'app-lang-toggle',
  imports: [TranslatePipe],
  template: `
    <div role="group" [attr.aria-label]="'Língua' | t">
      <button type="button" [attr.aria-pressed]="i18n.lang() === 'pt'" (click)="i18n.lang.set('pt')">
        Português
      </button>
      <button type="button" [attr.aria-pressed]="i18n.lang() === 'en'" (click)="i18n.lang.set('en')">
        English
      </button>
    </div>
  `,
  styles: `
    div {
      display: flex;
      gap: 16px;
    }
    button {
      padding: 6px 0;
      border: 0;
      border-bottom: 2px solid transparent;
      background: none;
      color: var(--white);
      font-weight: 600;
      opacity: 0.7;
      cursor: pointer;
    }
    button[aria-pressed='true'] {
      border-bottom-color: var(--white);
      opacity: 1;
    }
  `,
})
export class LangToggle {
  protected readonly i18n = inject(I18n);
}
