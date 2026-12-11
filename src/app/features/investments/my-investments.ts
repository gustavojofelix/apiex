import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../../core/auth/session';
import { PROJECT_TYPE_LABEL } from '../../core/catalog';
import { ProjectRepository } from '../../core/data/repositories';
import { I18n, MoneyPipe, TranslatePipe } from '../../core/i18n/i18n';
import { Project } from '../../core/models';
import { Icon } from '../../shared/icon';
import { load } from '../../shared/load';
import { Overlay } from '../../shared/overlay';
import { Loading, PageHeader, StatusBadge } from '../../shared/ui';

@Component({
  selector: 'app-my-investments',
  imports: [RouterLink, Icon, PageHeader, Loading, StatusBadge, TranslatePipe, MoneyPipe],
  template: `
    <app-page-header icon="chart" [title]="'Meus investimentos' | t" back="/investimentos">
      <a class="btn btn-primary" routerLink="/investimentos/submeter">
        <app-icon name="add" [size]="18" />{{ 'Submeter projecto' | t }}
      </a>
    </app-page-header>

    @if (projects.value(); as list) {
      @if (list.length) {
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>{{ 'Título do projecto' | t }}</th>
                <th>{{ 'Estado' | t }}</th>
                <th>{{ 'Tipo' | t }}</th>
                <th>{{ 'Cód.' | t }}</th>
                <th class="num">{{ 'Investimento' | t }}</th>
                <th><span class="sr-only">{{ 'Acções' | t }}</span></th>
              </tr>
            </thead>
            <tbody>
              @for (project of list; track project.id) {
                <tr>
                  <td class="wrap">{{ project.details.title || ('Sem título' | t) }}</td>
                  <td><app-status [status]="project.status" /></td>
                  <td>{{ typeLabel[project.details.type] | t }}</td>
                  <td>
                    @if (project.code) {
                      <span class="code">{{ project.code }}</span>
                    } @else {
                      —
                    }
                  </td>
                  <td class="num">
                    {{ project.details.investmentAmount | money: project.details.investmentCurrency }}
                  </td>
                  <td>
                    <div class="actions-cell">
                      @if (project.status === 'draft') {
                        <a
                          class="btn btn-soft accent btn-sm"
                          routerLink="/investimentos/submeter"
                          [queryParams]="{ id: project.id }"
                        >
                          <app-icon name="edit" [size]="16" />{{ 'Continuar' | t }}
                        </a>
                        <button
                          type="button"
                          class="btn btn-soft danger btn-sm btn-icon"
                          [attr.aria-label]="'Eliminar' | t"
                          [title]="'Eliminar' | t"
                          (click)="remove(project)"
                        >
                          <app-icon name="delete" [size]="17" />
                        </button>
                      } @else {
                        @if (project.status === 'changes_requested') {
                          <a
                            class="btn btn-soft accent btn-sm"
                            routerLink="/investimentos/submeter"
                            [queryParams]="{ id: project.id }"
                          >
                            <app-icon name="edit" [size]="16" />{{ 'Corrigir' | t }}
                          </a>
                        }
                        <a class="btn btn-soft btn-sm" [routerLink]="['/investimentos', project.id]">
                          <app-icon name="eye" [size]="16" />{{ 'Abrir' | t }}
                        </a>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <div class="card blank">
          <span class="icon-tile grey"><app-icon name="folder-add" /></span>
          <p>{{ 'Ainda não tem projectos.' | t }}</p>
        </div>
      }
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .blank {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      padding: 48px 20px;
      color: var(--muted);
    }
    td.wrap {
      font-weight: 600;
    }
  `,
})
export class MyInvestments {
  private readonly repo = inject(ProjectRepository);
  private readonly session = inject(Session);
  private readonly i18n = inject(I18n);
  private readonly overlay = inject(Overlay);
  protected readonly typeLabel = PROJECT_TYPE_LABEL;
  protected readonly projects = load(() => this.repo.listByEntity(this.session.entity()!.id));

  protected async remove(project: Project): Promise<void> {
    const title = project.details.title || this.i18n.t('Sem título');
    const sure = await this.overlay.confirm({
      title: this.i18n.t('Eliminar o rascunho "{title}"?', { title }),
      message: 'Esta acção não pode ser desfeita.',
      confirmLabel: 'Eliminar',
      danger: true,
    });
    if (!sure) return;
    await this.repo.deleteDraft(project.id);
    await this.projects.reload();
    this.overlay.toast('Rascunho eliminado.');
  }
}
