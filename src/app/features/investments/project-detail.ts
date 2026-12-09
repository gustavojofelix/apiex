import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Session } from '../../core/auth/session';
import { PROJECT_TYPE_LABEL } from '../../core/catalog';
import { DataError, EntityRepository, ProjectRepository } from '../../core/data/repositories';
import { I18N_PIPES } from '../../core/i18n/i18n';
import { ProjectStatus } from '../../core/models';
import { Icon } from '../../shared/icon';
import { load } from '../../shared/load';
import { Loading, PageHeader, StatusBadge } from '../../shared/ui';

/**
 * Project record. Investors see their own projects read-only; with the route
 * data `staff: true` it also shows the review actions.
 */
@Component({
  selector: 'app-project-detail',
  imports: [PageHeader, Loading, StatusBadge, Icon, ...I18N_PIPES],
  templateUrl: './project-detail.html',
  styles: `
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      margin-bottom: 8px;
    }
    .head h2 {
      font-size: 20px;
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      gap: 10px;
      padding: 10px 0;
      border-top: 1px solid var(--line);
    }
    li small {
      display: block;
      color: var(--muted);
    }
    .review {
      max-width: 760px;
      margin-top: 28px;
    }
    .review h2 {
      margin-bottom: 12px;
      font-size: 18px;
    }
    .review .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 14px;
    }
    .notice {
      margin-top: 12px;
    }
  `,
})
export class ProjectDetail {
  private readonly projects = inject(ProjectRepository);
  private readonly entities = inject(EntityRepository);
  private readonly session = inject(Session);

  private readonly route = inject(ActivatedRoute).snapshot;
  private readonly id = this.route.paramMap.get('id') ?? '';
  /** Route data: true in the backoffice. */
  protected readonly staff = this.route.data['staff'] === true;

  protected readonly typeLabel = PROJECT_TYPE_LABEL;
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly data = load(async () => {
    const project = await this.projects.get(this.id);
    if (!project) return null;
    // An investor may only open projects of their own entity.
    if (!this.staff && project.entityId !== this.session.entity()?.id) return null;
    return { project, entity: await this.entities.get(project.entityId) };
  });

  protected readonly backLink = computed(() => (this.staff ? '/admin/projectos' : '/investimentos/meus'));
  protected readonly open = computed(() => {
    const status = this.data.value()?.project.status;
    return status === 'pending' || status === 'in_review';
  });

  protected async decide(status: ProjectStatus, note: string): Promise<void> {
    if (status === 'rejected' && !note.trim()) {
      this.error.set('Indique o motivo da rejeição.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.projects.setStatus(this.id, status, note.trim(), this.session.user()!.name);
      await this.data.reload();
    } catch (error) {
      this.error.set(error instanceof DataError ? error.message : 'Não foi possível guardar. Tente novamente.');
    } finally {
      this.busy.set(false);
    }
  }
}
