import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  OPEN_STATUSES,
  PROJECT_EVENT_LABEL,
  PROJECT_STATUS_LABEL,
  PROJECT_TYPE_LABEL,
} from '../../core/catalog';
import { Session } from '../../core/auth/session';
import {
  AuthRepository,
  DataError,
  EntityRepository,
  ProjectRepository,
} from '../../core/data/repositories';
import { I18N_PIPES, I18n } from '../../core/i18n/i18n';
import { Entity, EntityStatus, ProjectStatus } from '../../core/models';
import { BarList, ChartRow, ColumnChart } from '../../shared/charts';
import { Icon } from '../../shared/icon';
import { load } from '../../shared/load';
import { Overlay } from '../../shared/overlay';
import { Loading, PageHeader, StatusBadge } from '../../shared/ui';

const MONTHS_SHOWN = 12;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Backoffice home: what needs attention, what just happened, and how the pipeline looks. */
@Component({
  selector: 'app-admin-overview',
  imports: [RouterLink, Icon, PageHeader, Loading, StatusBadge, BarList, ColumnChart, ...I18N_PIPES],
  template: `
    <app-page-header icon="dashboard" [title]="'Visão geral' | t" />
    @if (counts.value(); as c) {
      <ul class="stats">
        <li>
          <a class="stat" routerLink="/admin/entidades">
            <span class="icon-tile amber"><app-icon name="business" /></span>
            <span class="stat-text"><strong>{{ c.pendingEntities }}</strong><span class="stat-label">{{ 'Registos de entidades por aprovar' | t }}</span></span>
            <app-icon class="go" name="chevron" />
          </a>
        </li>
        <li>
          <a class="stat" routerLink="/admin/projectos" [queryParams]="{ ver: 'por-atribuir' }">
            <span class="icon-tile "><app-icon name="person-add" /></span>
            <span class="stat-text"><strong>{{ c.unassigned }}</strong><span class="stat-label">{{ 'Projectos por atribuir' | t }}</span></span>
            <app-icon class="go" name="chevron" />
          </a>
        </li>
        <li>
          <a class="stat" routerLink="/admin/projectos" [queryParams]="{ ver: 'meus' }">
            <span class="icon-tile dark"><app-icon name="person" /></span>
            <span class="stat-text"><strong>{{ c.mine }}</strong><span class="stat-label">{{ 'Projectos a meu cargo, em aberto' | t }}</span></span>
            <app-icon class="go" name="chevron" />
          </a>
        </li>
        <li>
          <a class="stat" routerLink="/admin/projectos">
            <span class="icon-tile blue"><app-icon name="clock" /></span>
            <span class="stat-text"><strong>{{ c.inReview }}</strong><span class="stat-label">{{ 'Projectos em análise' | t }}</span></span>
            <app-icon class="go" name="chevron" />
          </a>
        </li>
        <li>
          <a class="stat" routerLink="/admin/projectos">
            <span class="icon-tile purple"><app-icon name="undo" /></span>
            <span class="stat-text"><strong>{{ c.waiting }}</strong><span class="stat-label">{{ 'À espera de correcções do investidor' | t }}</span></span>
            <app-icon class="go" name="chevron" />
          </a>
        </li>
        <li class="wide">
          <div class="stat">
            <span class="icon-tile green"><app-icon name="trending" /></span>
            <span class="stat-text"><strong>{{ c.approvedUsd | usd }}</strong><span class="stat-label">{{ 'Investimento aprovado (total)' | t }}</span></span>
          </div>
        </li>
      </ul>

      <div class="grid two">
        <section class="card">
          <h2><app-icon name="person" [size]="20" />{{ 'A minha fila' | t }}</h2>
          <ul class="rows">
            @for (item of queue(); track item.id) {
              <li>
                <a [routerLink]="['/admin/projectos', item.id]">
                  <span class="code">{{ item.code }}</span>
                  <span class="title">
                    <strong>{{ item.title }}</strong>
                    <small>{{ item.reason | t }} · {{ 'há {n} dias' | t: { n: item.days } }}</small>
                  </span>
                  <app-status [status]="item.status" />
                  <app-icon class="go" name="chevron" [size]="20" />
                </a>
              </li>
            } @empty {
              <li class="none">
                <app-icon name="check-circle" />{{ 'Não tem projectos à espera de uma acção sua.' | t }}
              </li>
            }
          </ul>
        </section>

        <section class="card">
          <h2><app-icon name="history" [size]="20" />{{ 'Actividade recente' | t }}</h2>
          <ol class="feed">
            @for (event of activity(); track $index) {
              <li [class]="event.type">
                <span class="dot" aria-hidden="true"></span>
                <a [routerLink]="['/admin/projectos', event.projectId]">
                  <strong>{{ eventLabel[event.type] | t }}</strong> · {{ event.code }} {{ event.title }}
                  <small>{{ event.at | dateTime }} · {{ event.actor }}</small>
                </a>
              </li>
            }
          </ol>
        </section>
      </div>

      <div class="grid three">
        <section class="card">
          <h2>{{ 'Projectos por estado' | t }}</h2>
          <app-bar-list [rows]="byStatus()" />
        </section>
        <section class="card">
          <h2>{{ 'Submissões nos últimos 12 meses' | t }}</h2>
          <app-column-chart [rows]="byMonth()" [label]="'Submissões nos últimos 12 meses' | t" />
        </section>
        <section class="card">
          <h2>{{ 'Investimento aprovado por sector' | t }}</h2>
          <app-bar-list [rows]="bySector()" />
        </section>
      </div>
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .grid {
      display: grid;
      gap: 16px;
      margin-top: 16px;
    }
    .two {
      grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
    }
    .three {
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    }
    h2 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 16px;
      font-size: 16px;
    }
    h2 app-icon {
      color: var(--red);
    }
    .rows,
    .feed {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .rows a {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 0 -10px;
      padding: 10px;
      border-radius: 12px;
      color: var(--ink);
      text-decoration: none;
      transition: background-color 0.15s;
    }
    .rows a:hover {
      background: var(--canvas);
    }
    .title {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
      line-height: 1.3;
    }
    .title strong {
      overflow: hidden;
      font-size: 14px;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    small {
      display: block;
      font-size: 12.5px;
      color: var(--muted);
    }
    .go {
      color: #b0b6c3;
    }
    .none {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 0;
      color: var(--ok);
    }
    .feed li {
      position: relative;
      display: flex;
      gap: 12px;
      padding-bottom: 14px;
      color: var(--muted);
    }
    .feed li:not(:last-child)::before {
      content: '';
      position: absolute;
      top: 14px;
      bottom: -4px;
      left: 4px;
      width: 2px;
      background: var(--line);
    }
    .dot {
      position: relative;
      flex: none;
      width: 10px;
      height: 10px;
      margin-top: 6px;
      border-radius: 50%;
      background: currentColor;
    }
    .feed .approved {
      color: var(--ok);
    }
    .feed .rejected {
      color: var(--red);
    }
    .feed .changes_requested {
      color: var(--note);
    }
    .feed .assigned,
    .feed .review_started {
      color: var(--info);
    }
    .feed a {
      min-width: 0;
      color: var(--ink);
      font-size: 13.5px;
      text-decoration: none;
    }
    .feed a:hover strong {
      color: var(--red);
    }
  `,
})
export class AdminOverview {
  private readonly entities = inject(EntityRepository);
  private readonly projects = inject(ProjectRepository);
  private readonly session = inject(Session);
  private readonly i18n = inject(I18n);

  protected readonly eventLabel = PROJECT_EVENT_LABEL;

  private readonly data = load(async () => {
    const [entities, projects] = await Promise.all([this.entities.listAll(), this.projects.listSubmitted()]);
    return { entities, projects };
  });
  private readonly list = computed(() => this.data.value()?.projects ?? []);

  protected readonly counts = {
    value: computed(() => {
      const data = this.data.value();
      if (!data) return undefined;
      const { entities, projects } = data;
      const withStatus = (status: ProjectStatus) => projects.filter((p) => p.status === status);
      const open = projects.filter((p) => OPEN_STATUSES.includes(p.status));
      const me = this.session.user()?.id;
      return {
        pendingEntities: entities.filter((e) => e.status === 'pending').length,
        unassigned: open.filter((p) => !p.assigneeId).length,
        mine: open.filter((p) => p.assigneeId === me).length,
        inReview: withStatus('in_review').length,
        waiting: withStatus('changes_requested').length,
        approvedUsd: withStatus('approved').reduce((sum, p) => sum + (p.details.investmentUsd ?? 0), 0),
      };
    }),
  };

  /** Open projects this user has to move: their own, plus the unassigned ones for a supervisor. */
  protected readonly queue = computed(() => {
    const me = this.session.user()?.id;
    const supervisor = this.session.isSupervisor();
    return this.list()
      .filter((p) => OPEN_STATUSES.includes(p.status))
      .flatMap((p) => {
        if (supervisor && !p.assigneeId) return [{ project: p, reason: 'Por atribuir' }];
        if (p.assigneeId === me && p.status !== 'changes_requested') return [{ project: p, reason: 'Por analisar' }];
        return [];
      })
      .sort((a, b) => a.project.updatedAt.localeCompare(b.project.updatedAt))
      .slice(0, 6)
      .map(({ project, reason }) => ({
        id: project.id,
        code: project.code,
        title: project.details.title,
        status: project.status,
        reason,
        days: Math.max(0, Math.floor((Date.now() - new Date(project.updatedAt).getTime()) / DAY_MS)),
      }));
  });

  protected readonly activity = computed(() =>
    this.list()
      .flatMap((p) => p.history.map((event) => ({ ...event, projectId: p.id, code: p.code, title: p.details.title })))
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 6),
  );

  protected readonly byStatus = computed<ChartRow[]>(() =>
    FILTERS.map((status) => {
      const value = this.list().filter((p) => p.status === status).length;
      return { label: this.i18n.t(PROJECT_STATUS_LABEL[status]), value, display: String(value) };
    }),
  );

  protected readonly byMonth = computed<ChartRow[]>(() => {
    const submitted = this.list().flatMap((p) => p.history.find((e) => e.type === 'submitted')?.at.slice(0, 7) ?? []);
    const month = new Intl.DateTimeFormat(this.i18n.lang(), { month: 'short', timeZone: 'UTC' });
    const now = new Date();
    return Array.from({ length: MONTHS_SHOWN }, (_, i) => {
      const date = new Date(Date.UTC(now.getFullYear(), now.getMonth() - (MONTHS_SHOWN - 1 - i), 1));
      const value = submitted.filter((key) => key === date.toISOString().slice(0, 7)).length;
      return { label: month.format(date).replace('.', ''), value, display: String(value) };
    });
  });

  protected readonly bySector = computed<ChartRow[]>(() => {
    const totals = new Map<string, number>();
    for (const p of this.list()) {
      if (p.status !== 'approved') continue;
      totals.set(p.details.sector, (totals.get(p.details.sector) ?? 0) + (p.details.investmentUsd ?? 0));
    }
    return [...totals]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([sector, value]) => ({ label: this.i18n.t(sector), value, display: this.i18n.usd(value) }));
  });
}

@Component({
  selector: 'app-admin-entities',
  imports: [Icon, PageHeader, Loading, StatusBadge, ...I18N_PIPES],
  template: `
    <app-page-header icon="business" [title]="'Entidades' | t" />
    @if (error()) {
      <p class="notice error" role="alert">{{ error() | t }}</p>
    }
    @if (entities.value(); as list) {
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'Entidade' | t }}</th>
              <th>{{ 'Identificação fiscal' | t }}</th>
              <th>{{ 'País' | t }}</th>
              <th>{{ 'Documento' | t }}</th>
              <th>{{ 'Registada em' | t }}</th>
              <th>{{ 'Estado' | t }}</th>
              <th><span class="sr-only">{{ 'Acções' | t }}</span></th>
            </tr>
          </thead>
          <tbody>
            @for (entity of list; track entity.id) {
              <tr>
                <td class="wrap">
                  <strong>{{ entity.name }}</strong><br /><span class="muted">{{ entity.email }}</span>
                </td>
                <td>{{ entity.taxId }}</td>
                <td>{{ entity.country | country }}</td>
                <td>
                  @if (entity.proofDocument; as proof) {
                    <button type="button" class="doc" [title]="proof.name" (click)="overlay.preview(proof)">
                      <app-icon name="file" [size]="16" /><span>{{ proof.name }}</span>
                    </button>
                  } @else {
                    —
                  }
                </td>
                <td>{{ entity.createdAt | localDate: 'medium' }}</td>
                <td><app-status [status]="entity.status" /></td>
                <td>
                  @if (entity.status === 'pending') {
                    <div class="actions-cell">
                      <button type="button" class="btn btn-soft ok btn-sm" [disabled]="busy()" (click)="decide(entity, 'approved')">
                        <app-icon name="check" [size]="16" />{{ 'Aprovar' | t }}
                      </button>
                      <button
                        type="button"
                        class="btn btn-soft danger btn-sm btn-icon"
                        [disabled]="busy()"
                        [attr.aria-label]="'Rejeitar' | t"
                        [title]="'Rejeitar' | t"
                        (click)="decide(entity, 'rejected')"
                      >
                        <app-icon name="close" [size]="17" />
                      </button>
                    </div>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .notice {
      margin-bottom: 16px;
    }
    .doc {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      max-width: 160px;
      padding: 4px 8px;
      border: 0;
      border-radius: 8px;
      background: var(--surface);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .doc:hover {
      background: var(--red-soft);
      color: var(--red-dark);
    }
    .doc span {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .doc app-icon {
      color: var(--red);
    }
  `,
})
export class AdminEntities {
  private readonly repo = inject(EntityRepository);
  protected readonly overlay = inject(Overlay);
  private readonly i18n = inject(I18n);

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly entities = load(() => this.repo.listAll());

  protected async decide(entity: Entity, status: EntityStatus): Promise<void> {
    let note = '';
    if (status === 'rejected') {
      // A rejection must tell the applicant why.
      const answer = await this.overlay.prompt({
        title: this.i18n.t('Rejeitar o registo de {name}?', { name: entity.name }),
        message: 'A entidade é notificada e vê o motivo que indicar.',
        inputLabel: 'Motivo da rejeição',
        confirmLabel: 'Rejeitar',
        danger: true,
      });
      if (!answer) return;
      note = answer;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.repo.setStatus(entity.id, status, note);
      await this.entities.reload();
      this.overlay.toast(status === 'approved' ? 'Entidade aprovada.' : 'Entidade rejeitada.');
    } catch (error) {
      this.error.set(error instanceof DataError ? error.message : 'Não foi possível guardar. Tente novamente.');
    } finally {
      this.busy.set(false);
    }
  }
}

const FILTERS: ProjectStatus[] = ['pending', 'in_review', 'changes_requested', 'approved', 'rejected'];

/** Whose projects to list. The values appear in the URL (`?ver=`). */
type Scope = 'todos' | 'meus' | 'por-atribuir';

@Component({
  selector: 'app-admin-projects',
  imports: [RouterLink, Icon, PageHeader, Loading, StatusBadge, ...I18N_PIPES],
  template: `
    <app-page-header icon="chart" [title]="'Projectos' | t" />
    <div class="filter-bar">
      <label class="field">
        <span class="field-label">{{ 'Ver' | t }}</span>
        <select #view class="input" [value]="scope()" (change)="scope.set($any(view.value))">
          <option value="todos">{{ 'Todos os projectos' | t }}</option>
          <option value="meus">{{ 'A meu cargo' | t }}</option>
          <option value="por-atribuir">{{ 'Por atribuir' | t }}</option>
        </select>
      </label>
      <label class="field">
        <span class="field-label">{{ 'Estado' | t }}</span>
        <select #status class="input" (change)="filter.set(status.value)">
          <option value="">{{ 'Todos' | t }}</option>
          @for (option of filters; track option) {
            <option [value]="option">{{ statusLabel[option] | t }}</option>
          }
        </select>
      </label>
    </div>

    @if (data.value(); as d) {
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'Cód.' | t }}</th>
              <th>{{ 'Projecto' | t }}</th>
              <th>{{ 'Tipo' | t }}</th>
              <th>{{ 'Estado' | t }}</th>
              <th>{{ 'Técnico' | t }}</th>
              <th class="num">{{ 'Investimento' | t }}</th>
              <th>{{ 'Actualizado em' | t }}</th>
              <th><span class="sr-only">{{ 'Acções' | t }}</span></th>
            </tr>
          </thead>
          <tbody>
            @for (project of filtered(); track project.id) {
              <tr>
                <td><span class="code">{{ project.code }}</span></td>
                <td class="wrap">
                  <a [routerLink]="['/admin/projectos', project.id]">{{ project.details.title }}</a>
                  <small class="muted">{{ d.entityNames.get(project.entityId) }}</small>
                </td>
                <td>{{ typeLabel[project.details.type] | t }}</td>
                <td><app-status [status]="project.status" /></td>
                <td>
                  @if (project.assigneeId) {
                    <span class="person"><app-icon name="person" [size]="15" />{{ d.staffNames.get(project.assigneeId) }}</span>
                  } @else {
                    <span class="unassigned">{{ 'Por atribuir' | t }}</span>
                  }
                </td>
                <td class="num">
                  {{ project.details.investmentAmount | money: project.details.investmentCurrency }}
                </td>
                <td>{{ project.updatedAt | localDate: 'medium' }}</td>
                <td>
                  <div class="actions-cell">
                    <a
                      class="btn btn-soft btn-sm btn-icon"
                      [routerLink]="['/admin/projectos', project.id]"
                      [attr.aria-label]="'Abrir' | t"
                      [title]="'Abrir' | t"
                    >
                      <app-icon name="eye" [size]="17" />
                    </a>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="8" class="empty">{{ 'Nenhum projecto encontrado.' | t }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .table th,
    .table td {
      padding-inline: 11px;
    }
    .table td.wrap {
      min-width: 150px;
    }
    td small {
      display: block;
      font-size: 12.5px;
    }
    .person {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .person app-icon {
      color: var(--muted);
    }
    .unassigned {
      padding: 2px 9px;
      border: 1px dashed var(--line-strong);
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
    }
  `,
})
export class AdminProjects {
  private readonly projects = inject(ProjectRepository);
  private readonly entities = inject(EntityRepository);
  private readonly auth = inject(AuthRepository);
  private readonly session = inject(Session);

  protected readonly filters = FILTERS;
  protected readonly statusLabel = PROJECT_STATUS_LABEL;
  protected readonly typeLabel = PROJECT_TYPE_LABEL;
  protected readonly filter = signal('');
  protected readonly scope = signal<Scope>(
    (inject(ActivatedRoute).snapshot.queryParamMap.get('ver') as Scope | null) ?? 'todos',
  );

  protected readonly data = load(async () => {
    const [projects, entities, staff] = await Promise.all([
      this.projects.listSubmitted(),
      this.entities.listAll(),
      this.auth.listStaff(),
    ]);
    return {
      projects,
      entityNames: new Map(entities.map((e) => [e.id, e.name])),
      staffNames: new Map(staff.map((u) => [u.id, u.name])),
    };
  });

  protected readonly filtered = computed(() => {
    const status = this.filter();
    const scope = this.scope();
    const me = this.session.user()?.id;
    return (this.data.value()?.projects ?? []).filter(
      (p) =>
        (!status || p.status === status) &&
        (scope !== 'meus' || p.assigneeId === me) &&
        (scope !== 'por-atribuir' || (!p.assigneeId && OPEN_STATUSES.includes(p.status))),
    );
  });
}
