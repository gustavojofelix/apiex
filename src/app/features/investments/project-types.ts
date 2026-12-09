import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PROJECT_TYPES } from '../../core/catalog';
import { TranslatePipe } from '../../core/i18n/i18n';
import { PageHeader } from '../../shared/ui';

@Component({
  selector: 'app-project-types',
  imports: [RouterLink, PageHeader, TranslatePipe],
  template: `
    <app-page-header icon="globe" [title]="'Tipos de projecto' | t" back="/investimentos" />
    @for (type of types; track type.value) {
      <section>
        <h2>{{ type.title | t }}</h2>
        <p>{{ type.summary | t }}</p>
        <div>
          <a class="btn btn-primary" routerLink="/investimentos/submeter" [queryParams]="{ tipo: type.value }">
            {{ 'Submeter projecto' | t }}
          </a>
          <a class="btn btn-outline" routerLink="/entidades">{{ 'Aceder entidades' | t }}</a>
        </div>
      </section>
    }
  `,
  styles: `
    /* Dark panel stands in for the port photograph of the original design. */
    section {
      margin-bottom: 20px;
      padding: 36px clamp(20px, 6vw, 72px);
      border-radius: var(--radius);
      background: linear-gradient(135deg, #2b2623, #4a4441);
      color: var(--white);
      text-align: center;
    }
    h2 {
      font-size: 24px;
    }
    p {
      max-width: 44em;
      margin: 16px auto 24px;
    }
    div {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 14px;
    }
  `,
})
export class ProjectTypes {
  protected readonly types = PROJECT_TYPES;
}
