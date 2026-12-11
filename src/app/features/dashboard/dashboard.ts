import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../../core/auth/session';
import { PROJECT_TYPES, SHOW_NEWS_AND_EVENTS } from '../../core/catalog';
import { ContentRepository } from '../../core/data/repositories';
import { I18N_PIPES } from '../../core/i18n/i18n';
import { load } from '../../shared/load';
import { Icon, IconName } from '../../shared/icon';
import { Loading, StatusBadge } from '../../shared/ui';
import { OPEN_STATUSES } from '../../core/catalog';
import { MessageRepository, ProjectRepository } from '../../core/data/repositories';
import { Project, ProjectStatus, ProjectType } from '../../core/models';

interface StepInfo {
  /** Lower comes first: what the investor must act on leads the list. */
  order: number;
  step: string;
  action: string;
  icon: IconName;
  tone: string;
}

const NEXT_STEP: Record<ProjectStatus, StepInfo> = {
  changes_requested: { order: 0, step: 'Comentários da APIEX por responder: {n}', action: 'Corrigir', icon: 'edit', tone: 'purple' },
  draft: { order: 1, step: 'Rascunho por concluir e enviar', action: 'Continuar', icon: 'folder-add', tone: 'grey' },
  in_review: { order: 2, step: 'Em análise pela APIEX', action: 'Abrir', icon: 'search', tone: 'blue' },
  pending: { order: 2, step: 'A aguardar atribuição a um técnico', action: 'Abrir', icon: 'clock', tone: 'amber' },
  approved: { order: 3, step: 'Aprovado: entregue a declaração anual quando for devida', action: 'Abrir', icon: 'check-circle', tone: 'green' },
  rejected: { order: 3, step: 'Rejeitado: veja a nota da APIEX', action: 'Abrir', icon: 'close', tone: '' },
};

function nextStep(project: Project, comments: number) {
  const info = NEXT_STEP[project.status];
  const edits = project.status === 'draft' || project.status === 'changes_requested';
  return {
    ...info,
    id: project.id,
    title: project.details.title,
    status: project.status,
    comments,
    urgent: edits,
    step: project.status === 'pending' && project.assigneeId ? 'Atribuído: a aguardar o início da análise' : info.step,
    link: edits ? '/investimentos/submeter' : `/investimentos/${project.id}`,
    query: edits ? { id: project.id } : {},
  };
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Icon, Loading, StatusBadge, ...I18N_PIPES],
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

    @if (summary.value()?.next; as next) {
      @if (next.length) {
        <h2 class="section-title">{{ 'Os seus projectos: próximos passos' | t }}</h2>
        <ul class="next card">
          @for (item of next; track item.id) {
            <li>
              <span class="icon-tile" [class]="item.tone"><app-icon [name]="item.icon" [size]="20" /></span>
              <span class="next-text">
                <strong>{{ item.title || ('Sem título' | t) }}</strong>
                <small>{{ item.step | t: { n: item.comments } }}</small>
              </span>
              <app-status [status]="item.status" />
              <a
                class="btn btn-sm"
                [class]="item.urgent ? 'btn-primary' : 'btn-soft'"
                [routerLink]="item.link"
                [queryParams]="item.query"
              >
                {{ item.action | t }}<app-icon name="arrow" [size]="15" />
              </a>
            </li>
          }
        </ul>
      }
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
    .next {
      margin: 0;
      padding: 6px 18px;
      list-style: none;
    }
    .next li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px 14px;
      padding: 13px 0;
    }
    .next li + li {
      border-top: 1px solid var(--line);
    }
    .next .icon-tile {
      width: 40px;
      height: 40px;
    }
    .next-text {
      display: flex;
      flex: 1 1 240px;
      flex-direction: column;
      min-width: 0;
      line-height: 1.35;
    }
    .next-text small {
      font-size: 13px;
      color: var(--muted);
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
  private readonly messages = inject(MessageRepository);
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
    // Open review comments are what the investor has to answer when changes were requested.
    const comments = new Map(
      await Promise.all(
        list
          .filter((p) => p.status === 'changes_requested')
          .map(async (p) => {
            const messages = await this.messages.listByProject(p.id);
            return [p.id, messages.filter((m) => m.anchor && !m.resolved).length] as const;
          }),
      ),
    );
    const next = [...list]
      .sort(
        (a, b) => NEXT_STEP[a.status].order - NEXT_STEP[b.status].order || b.updatedAt.localeCompare(a.updatedAt),
      )
      .slice(0, 5)
      .map((p) => nextStep(p, comments.get(p.id) ?? 0));
    return {
      next,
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
