import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../../core/auth/session';
import { PROJECT_TYPES, SHOW_NEWS_AND_EVENTS } from '../../core/catalog';
import { ContentRepository } from '../../core/data/repositories';
import { I18N_PIPES } from '../../core/i18n/i18n';
import { load } from '../../shared/load';
import { Icon, IconName } from '../../shared/icon';
import { Loading } from '../../shared/ui';
import { OPEN_STATUSES } from '../../core/catalog';
import { ProjectRepository } from '../../core/data/repositories';
import { ProjectType } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Icon, Loading, ...I18N_PIPES],
  template: `
    <section class="hero">
      <div class="hero-text">
        <p class="eyebrow">{{ 'Painel de controlo' | t }}</p>
        <h1>{{ 'Olá, {name}' | t: { name: firstName() } }}</h1>
        <p>{{ 'Submeta projectos, acompanhe cada decisão e fale com a APIEX num só lugar.' | t }}</p>
        <div class="hero-actions">
          <a class="btn btn-primary" routerLink="/investimentos/submeter">
            <app-icon name="add" [size]="18" />{{ 'Submeter projecto' | t }}
          </a>
          <a class="btn btn-glass" routerLink="/investimentos/meus">
            <app-icon name="chart" [size]="18" />{{ 'Meus investimentos' | t }}
          </a>
        </div>
      </div>
      <div class="orb one" aria-hidden="true"></div>
      <div class="orb two" aria-hidden="true"></div>
    </section>

    @if (session.entity()?.status === 'pending') {
      <p class="notice">
        {{ 'O registo da sua entidade aguarda aprovação da APIEX. Pode preparar rascunhos entretanto.' | t }}
      </p>
    } @else if (session.entity()?.status === 'rejected') {
      <p class="notice error">
        {{ 'O registo da sua entidade foi rejeitado.' | t }} {{ session.entity()?.statusNote }}
      </p>
    }

    @if (summary.value(); as s) {
      <ul class="stats">
        <li>
          <a class="stat" routerLink="/investimentos/meus">
            <span class="icon-tile dark"><app-icon name="folder" /></span>
            <span class="stat-text"><strong>{{ s.total }}</strong><span class="stat-label">{{ 'Projectos' | t }}</span></span>
            <app-icon class="go" name="chevron" />
          </a>
        </li>
        <li>
          <a class="stat" routerLink="/investimentos/meus">
            <span class="icon-tile blue"><app-icon name="clock" /></span>
            <span class="stat-text"><strong>{{ s.open }}</strong><span class="stat-label">{{ 'Em apreciação' | t }}</span></span>
            <app-icon class="go" name="chevron" />
          </a>
        </li>
        <li>
          <a class="stat" routerLink="/investimentos/meus">
            <span class="icon-tile purple"><app-icon name="edit" /></span>
            <span class="stat-text"><strong>{{ s.changes }}</strong><span class="stat-label">{{ 'Correcções pedidas' | t }}</span></span>
            <app-icon class="go" name="chevron" />
          </a>
        </li>
        <li>
          <a class="stat" routerLink="/investimentos/meus">
            <span class="icon-tile green"><app-icon name="check-circle" /></span>
            <span class="stat-text"><strong>{{ s.approved }}</strong><span class="stat-label">{{ 'Aprovados' | t }}</span></span>
            <app-icon class="go" name="chevron" />
          </a>
        </li>
      </ul>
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

    <h2 class="section-title">{{ 'O que pretende fazer?' | t }}</h2>
    <div class="types">
      @for (type of types; track type.value) {
        <section class="card lift">
          <span class="icon-tile"><app-icon [name]="typeIcon[type.value]" /></span>
          <h2>{{ type.title | t }}</h2>
          <p class="muted">{{ type.summary | t }}</p>
          <div class="type-actions">
            <a
              class="btn btn-primary btn-sm"
              routerLink="/investimentos/submeter"
              [queryParams]="{ tipo: type.value }"
            >
              <app-icon name="add" [size]="16" />{{ 'Submeter projecto' | t }}
            </a>
            <a class="btn btn-soft btn-sm" routerLink="/entidades">
              <app-icon name="business" [size]="16" />{{ 'Aceder entidades' | t }}
            </a>
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    .hero {
      position: relative;
      overflow: hidden;
      margin-bottom: 20px;
      padding: clamp(24px, 4vw, 40px);
      border-radius: 22px;
      background: linear-gradient(120deg, #14171f 0%, #252a36 60%, #3a1420 100%);
      color: var(--white);
      box-shadow: var(--shadow-lg);
    }
    .hero-text {
      position: relative;
      z-index: 1;
      max-width: 620px;
    }
    .eyebrow {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #ff8fa3;
    }
    .hero h1 {
      margin: 6px 0 8px;
      font-size: clamp(26px, 3.4vw, 36px);
      line-height: 1.15;
      letter-spacing: -0.025em;
    }
    .hero p {
      color: rgb(255 255 255 / 78%);
    }
    .hero-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 22px;
    }
    .btn-glass {
      border-color: rgb(255 255 255 / 22%);
      background: rgb(255 255 255 / 10%);
      color: var(--white);
      backdrop-filter: blur(6px);
    }
    .btn-glass:hover {
      background: rgb(255 255 255 / 18%);
    }
    .orb {
      position: absolute;
      border-radius: 50%;
      filter: blur(50px);
      animation: drift 14s ease-in-out infinite alternate;
    }
    .orb.one {
      top: -90px;
      right: -40px;
      width: 320px;
      height: 320px;
      background: rgb(217 4 43 / 55%);
    }
    .orb.two {
      bottom: -140px;
      right: 24%;
      width: 280px;
      height: 280px;
      background: rgb(37 99 235 / 32%);
      animation-duration: 18s;
      animation-direction: alternate-reverse;
    }
    @keyframes drift {
      to {
        transform: translate(-50px, 30px) scale(1.15);
      }
    }
    .notice {
      margin-bottom: 20px;
    }
    .feeds,
    .types {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 16px;
    }
    .feeds {
      margin-top: 24px;
    }
    h2 {
      font-size: 18px;
    }
    .feeds h2 {
      margin-bottom: 12px;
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
      align-items: flex-start;
      gap: 10px;
      padding: 24px;
    }
    .types p {
      flex: 1;
      font-size: 13.5px;
    }
    .type-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
    }
  `,
})
export class Dashboard {
  private readonly content = inject(ContentRepository);
  protected readonly session = inject(Session);
  protected readonly types = PROJECT_TYPES;
  private readonly projects = inject(ProjectRepository);
  protected readonly typeIcon: Record<ProjectType, IconName> = {
    export: 'truck',
    purchase: 'cart',
    investment: 'trending',
  };
  protected readonly firstName = computed(() => (this.session.user()?.name ?? '').split(/\s+/)[0]);

  /** The investor's own projects, counted by where they stand. */
  protected readonly summary = load(async () => {
    const entity = this.session.entity();
    const list = entity ? await this.projects.listByEntity(entity.id) : [];
    return {
      total: list.length,
      open: list.filter((p) => OPEN_STATUSES.includes(p.status) && p.status !== 'changes_requested').length,
      changes: list.filter((p) => p.status === 'changes_requested').length,
      approved: list.filter((p) => p.status === 'approved').length,
    };
  });
  protected readonly showFeeds = SHOW_NEWS_AND_EVENTS;
  protected readonly news = load(() => (this.showFeeds ? this.content.news() : Promise.resolve([])));
  protected readonly events = load(() => (this.showFeeds ? this.content.events() : Promise.resolve([])));
}
