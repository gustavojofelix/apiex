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
import { Icon } from '../../shared/icon';
import { load } from '../../shared/load';
import { Loading, PageHeader, StatusBadge } from '../../shared/ui';

@Component({
  selector: 'app-admin-overview',
  imports: [RouterLink, Icon, PageHeader, Loading, ...I18N_PIPES],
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
    } @else {
      <app-loading />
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
                <td class="doc" [title]="entity.proofDocument?.name ?? ''">{{ entity.proofDocument?.name ?? '—' }}</td>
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
      max-width: 140px;
      overflow: hidden;
      text-overflow: ellipsis;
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
