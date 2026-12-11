import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PROJECT_TYPES } from '../../core/catalog';
import { TranslatePipe } from '../../core/i18n/i18n';
import { ProjectType } from '../../core/models';
import { Icon, IconName } from '../../shared/icon';
import { PageHeader } from '../../shared/ui';

@Component({
  selector: 'app-project-types',
  imports: [RouterLink, Icon, PageHeader, TranslatePipe],
  template: `
    <app-page-header icon="globe" [title]="'Tipos de projecto' | t" back="/investimentos" />
    <div class="grid">
      @for (type of types; track type.value) {
        <section class="card lift">
          <span class="icon-tile"><app-icon [name]="icons[type.value]" [size]="26" /></span>
          <h2>{{ type.title | t }}</h2>
          <p>{{ type.summary | t }}</p>
          <div>
            <a class="btn btn-primary" routerLink="/investimentos/submeter" [queryParams]="{ tipo: type.value }">
              <app-icon name="add" [size]="18" />{{ 'Submeter projecto' | t }}
            </a>
            <a class="btn btn-soft" routerLink="/entidades">
              <app-icon name="business" [size]="18" />{{ 'Aceder entidades' | t }}
            </a>
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 16px;
    }
    section {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 12px;
      padding: 28px;
    }
    .icon-tile {
      width: 54px;
      height: 54px;
      border-radius: 14px;
    }
    h2 {
      font-size: 21px;
    }
    p {
      flex: 1;
      color: var(--ink-2);
    }
    div div {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 8px;
    }
  `,
})
export class ProjectTypes {
  protected readonly types = PROJECT_TYPES;
  protected readonly icons: Record<ProjectType, IconName> = {
    export: 'truck',
    purchase: 'cart',
    investment: 'trending',
  };
}
