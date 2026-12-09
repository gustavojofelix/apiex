import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PROJECT_STATUS_LABEL, PROJECT_TYPE_LABEL } from '../../core/catalog';
import { DataError, EntityRepository, ProjectRepository } from '../../core/data/repositories';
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
          <a routerLink="/admin/projectos">
            <strong>{{ c.pendingProjects }}</strong>
            {{ 'Projectos pendentes' | t }}
          </a>
        </li>
        <li class="card">
          <a routerLink="/admin/projectos">
            <strong>{{ c.inReview }}</strong>
            {{ 'Projectos em análise' | t }}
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

  protected readonly counts = load(async () => {
    const [entities, projects] = await Promise.all([this.entities.listAll(), this.projects.listSubmitted()]);
    const withStatus = (status: ProjectStatus) => projects.filter((p) => p.status === status);
    return {
      pendingEntities: entities.filter((e) => e.status === 'pending').length,
      pendingProjects: withStatus('pending').length,
      inReview: withStatus('in_review').length,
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

const FILTERS: ProjectStatus[] = ['pending', 'in_review', 'approved', 'rejected'];

@Component({
  selector: 'app-admin-projects',
  imports: [RouterLink, PageHeader, Loading, StatusBadge, ...I18N_PIPES],
  template: `
    <app-page-header icon="chart" [title]="'Projectos' | t" />
    <label class="field filter">
      <span class="field-label">{{ 'Estado' | t }}</span>
      <select #status class="input" (change)="filter.set(status.value)">
        <option value="">{{ 'Todos' | t }}</option>
        @for (option of filters; track option) {
          <option [value]="option">{{ statusLabel[option] | t }}</option>
        }
      </select>
    </label>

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
              <th class="num">{{ 'Investimento US$' | t }}</th>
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
                <td class="num">{{ project.details.investmentUsd | usd }}</td>
                <td>{{ project.updatedAt | localDate: 'medium' }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" class="empty">{{ 'Nenhum projecto encontrado.' | t }}</td>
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
    .filter {
      max-width: 240px;
      margin-bottom: 16px;
    }
  `,
})
export class AdminProjects {
  private readonly projects = inject(ProjectRepository);
  private readonly entities = inject(EntityRepository);

  protected readonly filters = FILTERS;
  protected readonly statusLabel = PROJECT_STATUS_LABEL;
  protected readonly typeLabel = PROJECT_TYPE_LABEL;
  protected readonly filter = signal('');

  protected readonly data = load(async () => {
    const [projects, entities] = await Promise.all([this.projects.listSubmitted(), this.entities.listAll()]);
    return { projects, entityNames: new Map(entities.map((e) => [e.id, e.name])) };
  });

  protected readonly filtered = computed(() => {
    const status = this.filter();
    return (this.data.value()?.projects ?? []).filter((p) => !status || p.status === status);
  });
}
