import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { OPEN_STATUSES, PROJECT_STATUS_LABEL, PROJECT_TYPE_LABEL } from '../../core/catalog';
import { Session } from '../../core/auth/session';
import {
  AuthRepository,
  DataError,
  EntityRepository,
  ProjectRepository,
} from '../../core/data/repositories';
import { I18N_PIPES, I18n } from '../../core/i18n/i18n';
import { Entity, EntityStatus, ProjectStatus } from '../../core/models';
import { load } from '../../shared/load';
import { Loading, PageHeader, StatusBadge } from '../../shared/ui';

@Component({
  selector: 'app-admin-overview',
  imports: [RouterLink, PageHeader, Loading, ...I18N_PIPES],
  template: `
    <app-page-header icon="dashboard" [title]="'Visão geral' | t" />
    @if (counts.value(); as c) {
      <ul>
        <li class="card">
          <a routerLink="/admin/entidades">
            <strong>{{ c.pendingEntities }}</strong>
            {{ 'Registos de entidades por aprovar' | t }}
          </a>
        </li>
        <li class="card">
          <a routerLink="/admin/projectos" [queryParams]="{ ver: 'por-atribuir' }">
            <strong>{{ c.unassigned }}</strong>
            {{ 'Projectos por atribuir' | t }}
          </a>
        </li>
        <li class="card">
          <a routerLink="/admin/projectos" [queryParams]="{ ver: 'meus' }">
            <strong>{{ c.mine }}</strong>
            {{ 'Projectos a meu cargo, em aberto' | t }}
          </a>
        </li>
        <li class="card">
          <a routerLink="/admin/projectos">
            <strong>{{ c.inReview }}</strong>
            {{ 'Projectos em análise' | t }}
          </a>
        </li>
        <li class="card">
          <a routerLink="/admin/projectos">
            <strong>{{ c.waiting }}</strong>
            {{ 'À espera de correcções do investidor' | t }}
          </a>
        </li>
        <li class="card">
          <strong>{{ c.approvedUsd | usd }}</strong>
          {{ 'Investimento aprovado (total)' | t }}
        </li>
      </ul>
    } @else {
      <app-loading />
    }
  `,
  styles: `
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 20px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    a {
      color: var(--ink);
      text-decoration: none;
    }
    strong {
      display: block;
      font-size: 30px;
    }
    a strong {
      color: var(--red);
    }
  `,
})
export class AdminOverview {
  private readonly entities = inject(EntityRepository);
  private readonly projects = inject(ProjectRepository);
  private readonly session = inject(Session);

  protected readonly counts = load(async () => {
    const [entities, projects] = await Promise.all([this.entities.listAll(), this.projects.listSubmitted()]);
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
  });
}

@Component({
  selector: 'app-admin-entities',
  imports: [PageHeader, Loading, StatusBadge, ...I18N_PIPES],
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
                  {{ entity.name }}<br /><span class="muted">{{ entity.email }}</span>
                </td>
                <td>{{ entity.taxId }}</td>
                <td>{{ entity.country | country }}</td>
                <td>{{ entity.proofDocument?.name ?? '—' }}</td>
                <td>{{ entity.createdAt | localDate: 'medium' }}</td>
                <td><app-status [status]="entity.status" /></td>
                <td>
                  @if (entity.status === 'pending') {
                    <button type="button" class="btn btn-primary btn-sm" [disabled]="busy()" (click)="decide(entity, 'approved')">
                      {{ 'Aprovar' | t }}
                    </button>
                    <button type="button" class="btn btn-outline btn-sm" [disabled]="busy()" (click)="decide(entity, 'rejected')">
                      {{ 'Rejeitar' | t }}
                    </button>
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
    .btn + .btn {
      margin-left: 8px;
    }
    .notice {
      margin-bottom: 16px;
    }
  `,
})
export class AdminEntities {
  private readonly repo = inject(EntityRepository);
  private readonly i18n = inject(I18n);

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly entities = load(() => this.repo.listAll());

  protected async decide(entity: Entity, status: EntityStatus): Promise<void> {
    let note = '';
    if (status === 'rejected') {
      // A rejection must tell the applicant why.
      note = prompt(this.i18n.t('Motivo da rejeição de {name}:', { name: entity.name }))?.trim() ?? '';
      if (!note) return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.repo.setStatus(entity.id, status, note);
      await this.entities.reload();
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
  imports: [RouterLink, PageHeader, Loading, StatusBadge, ...I18N_PIPES],
  template: `
    <app-page-header icon="chart" [title]="'Projectos' | t" />
    <div class="filters">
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
              <th>{{ 'Título do projecto' | t }}</th>
              <th>{{ 'Entidade' | t }}</th>
              <th>{{ 'Tipo' | t }}</th>
              <th>{{ 'Estado' | t }}</th>
              <th>{{ 'Técnico responsável' | t }}</th>
              <th class="num">{{ 'Investimento' | t }}</th>
              <th>{{ 'Actualizado em' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (project of filtered(); track project.id) {
              <tr>
                <td><span class="code">{{ project.code }}</span></td>
                <td class="wrap">
                  <a [routerLink]="['/admin/projectos', project.id]">{{ project.details.title }}</a>
                </td>
                <td class="wrap">{{ d.entityNames.get(project.entityId) }}</td>
                <td>{{ typeLabel[project.details.type] | t }}</td>
                <td><app-status [status]="project.status" /></td>
                <td>
                  @if (project.assigneeId) {
                    {{ d.staffNames.get(project.assigneeId) }}
                  } @else {
                    <span class="muted">{{ 'Por atribuir' | t }}</span>
                  }
                </td>
                <td class="num">
                  {{ project.details.investmentAmount | money: project.details.investmentCurrency }}
                </td>
                <td>{{ project.updatedAt | localDate: 'medium' }}</td>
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
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      margin-bottom: 16px;
    }
    .filters .field {
      flex: 0 1 240px;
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
