import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../../core/auth/session';
import { PROJECT_TYPES, SHOW_NEWS_AND_EVENTS } from '../../core/catalog';
import { ContentRepository } from '../../core/data/repositories';
import { I18N_PIPES } from '../../core/i18n/i18n';
import { load } from '../../shared/load';
import { Loading, PageHeader } from '../../shared/ui';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, PageHeader, Loading, ...I18N_PIPES],
  template: `
    <app-page-header icon="home" [title]="'Painel de controlo' | t" />

    @if (session.entity()?.status === 'pending') {
      <p class="notice">
        {{ 'O registo da sua entidade aguarda aprovação da APIEX. Pode preparar rascunhos entretanto.' | t }}
      </p>
    } @else if (session.entity()?.status === 'rejected') {
      <p class="notice error">
        {{ 'O registo da sua entidade foi rejeitado.' | t }} {{ session.entity()?.statusNote }}
      </p>
    }

    @if (showFeeds) {
    <div class="feeds">
      <section class="card">
        <h2>{{ 'Últimas notícias' | t }}</h2>
        @if (news.value(); as items) {
          @for (item of items.slice(0, 3); track item.id) {
            <details>
              <summary>
                <strong>{{ item.title | loc }}</strong>
                <span class="muted">{{ item.date | localDate }}</span>
              </summary>
              <p>{{ item.body | loc }}</p>
            </details>
          } @empty {
            <p class="muted">{{ 'Sem notícias.' | t }}</p>
          }
        } @else {
          <app-loading />
        }
      </section>

      <section class="card">
        <h2>{{ 'Eventos' | t }}</h2>
        @if (events.value(); as items) {
          @for (item of items.slice(0, 3); track item.id) {
            <div class="event">
              <strong>{{ item.title | loc }}</strong>
              <span class="muted">
                {{ item.startDate | localDate }} – {{ item.endDate | localDate }} ·
                {{ item.location | loc }}
              </span>
            </div>
          } @empty {
            <p class="muted">{{ 'Sem eventos.' | t }}</p>
          }
        } @else {
          <app-loading />
        }
      </section>
    </div>
    }

    <div class="types">
      @for (type of types; track type.value) {
        <section class="card">
          <h2>{{ type.title | t }}</h2>
          <a
            class="btn btn-primary"
            routerLink="/investimentos/submeter"
            [queryParams]="{ tipo: type.value }"
          >
            {{ 'Submeter projecto' | t }}
          </a>
          <a class="btn btn-outline" routerLink="/entidades">{{ 'Aceder entidades' | t }}</a>
        </section>
      }
    </div>
  `,
  styles: `
    .notice {
      margin-bottom: 20px;
    }
    .feeds,
    .types {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 20px;
    }
    .feeds {
      margin-bottom: 28px;
    }
    h2 {
      margin-bottom: 12px;
      font-size: 18px;
    }
    details {
      padding: 8px 0;
      border-top: 1px solid var(--line);
    }
    summary {
      cursor: pointer;
    }
    summary span,
    .event span {
      display: block;
      font-size: 13px;
    }
    details p {
      margin-top: 8px;
      font-size: 14px;
    }
    .event {
      padding: 8px 0;
      border-top: 1px solid var(--line);
    }
    .types .card {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 12px;
      padding: 28px 24px;
      text-align: center;
    }
    .types h2 {
      font-size: 20px;
    }
  `,
})
export class Dashboard {
  private readonly content = inject(ContentRepository);
  protected readonly session = inject(Session);
  protected readonly types = PROJECT_TYPES;
  protected readonly showFeeds = SHOW_NEWS_AND_EVENTS;
  protected readonly news = load(() => (this.showFeeds ? this.content.news() : Promise.resolve([])));
  protected readonly events = load(() => (this.showFeeds ? this.content.events() : Promise.resolve([])));
}
