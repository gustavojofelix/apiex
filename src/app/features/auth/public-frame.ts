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
    :host {
      display: block;
      min-height: 100vh;
      background:
        radial-gradient(60% 320px at 15% 0%, rgb(217 4 43 / 28%), transparent 70%),
        linear-gradient(#12141b 0 300px, var(--canvas) 300px);
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 18px clamp(16px, 5vw, 72px);
    }
    a {
      text-decoration: none;
    }
    main {
      max-width: 860px;
      margin: 12px auto 56px;
      padding: clamp(20px, 4vw, 36px);
      border: 1px solid var(--line);
      border-radius: 22px;
      background: var(--white);
      box-shadow: var(--shadow-lg);
      animation: rise 0.4s ease-out;
    }
    @media (max-width: 900px) {
      main {
        margin-inline: 14px;
      }
    }
  `,
})
export class PublicFrame {}
