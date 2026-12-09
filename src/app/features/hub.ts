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
              <span>{{ tile.label | t }}</span>
              <app-icon [name]="tile.icon" [size]="48" />
            </a>
          } @else {
            <div class="card tile off">
              <span>{{ tile.label | t }}</span>
              <app-icon [name]="tile.icon" [size]="48" />
              <small>{{ 'Brevemente' | t }}</small>
            </div>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    ul {
      display: flex;
      flex-wrap: wrap;
      gap: 20px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .tile {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      width: 180px;
      min-height: 150px;
      color: var(--ink);
      font-weight: 500;
      text-align: center;
      text-decoration: none;
    }
    a.tile:hover {
      border-color: var(--red);
    }
    app-icon {
      color: var(--red);
    }
    .off {
      opacity: 0.6;
    }
    .off app-icon {
      color: var(--muted);
    }
    @media (max-width: 480px) {
      li {
        flex: 1 1 140px;
      }
      .tile {
        width: auto;
      }
    }
  `,
})
export class Hub {
  readonly title = input.required<string>();
  readonly icon = input.required<IconName>();
  readonly tiles = input.required<HubTile[]>();
}
