import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Logo } from '../../shared/ui';
import { LangToggle } from './lang-toggle';

/** Dark header bar + centred content, for public pages other than the login. */
@Component({
  selector: 'app-public-frame',
  imports: [RouterLink, Logo, LangToggle],
  template: `
    <header>
      <a routerLink="/entrar"><app-logo /></a>
      <app-lang-toggle />
    </header>
    <main><ng-content /></main>
  `,
  styles: `
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 14px clamp(16px, 5vw, 72px);
      background: var(--sidebar);
    }
    a {
      text-decoration: none;
    }
    main {
      max-width: 800px;
      margin: 0 auto;
      padding: 32px 20px 56px;
    }
  `,
})
export class PublicFrame {}
