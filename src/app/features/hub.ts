import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../core/i18n/i18n';
import { Icon, IconName } from '../shared/icon';
import { PageHeader } from '../shared/ui';

export interface HubTile {
  label: string;
  icon: IconName;
  /** Omit for a feature that is not available yet. */
  link?: string;
}

/** Section landing page made of tiles. Title, icon and tiles come from the route's `data`. */
@Component({
  selector: 'app-hub',
  imports: [RouterLink, Icon, PageHeader, TranslatePipe],
  template: `
    <app-page-header [icon]="icon()" [title]="title() | t" />
    <ul>
      @for (tile of tiles(); track tile.label) {
        <li>
          @if (tile.link) {
            <a class="card tile" [routerLink]="tile.link">
              <span class="icon-tile"><app-icon [name]="tile.icon" [size]="26" /></span>
              <span class="label">{{ tile.label | t }}</span>
              <app-icon class="go" name="arrow" [size]="20" />
            </a>
          } @else {
            <div class="card tile off">
              <span class="icon-tile grey"><app-icon [name]="tile.icon" [size]="26" /></span>
              <span class="label">{{ tile.label | t }}</span>
              <small>{{ 'Brevemente' | t }}</small>
            </div>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
      gap: 16px;
      max-width: 900px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .tile {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 28px;
      height: 100%;
      min-height: 160px;
      padding: 22px;
      color: var(--ink);
      font-size: 16px;
      font-weight: 600;
      text-decoration: none;
    }
    .icon-tile {
      width: 52px;
      height: 52px;
      border-radius: 14px;
    }
    .go {
      position: absolute;
      top: 24px;
      right: 22px;
      color: #b0b6c3;
      transition:
        color 0.15s,
        transform 0.15s;
    }
    a.tile:hover .go {
      color: var(--red);
      transform: translateX(4px);
    }
    .off {
      background: transparent;
      border-style: dashed;
      box-shadow: none;
      color: var(--muted);
    }
    small {
      position: absolute;
      top: 22px;
      right: 18px;
      padding: 2px 10px;
      border-radius: 999px;
      background: var(--surface);
      font-size: 11px;
      font-weight: 600;
    }
  `,
})
export class Hub {
  readonly title = input.required<string>();
  readonly icon = input.required<IconName>();
  readonly tiles = input.required<HubTile[]>();
}
