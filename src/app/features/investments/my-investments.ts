import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../../core/auth/session';
import { PROJECT_TYPE_LABEL } from '../../core/catalog';
import { ProjectRepository } from '../../core/data/repositories';
import { I18n, MoneyPipe, TranslatePipe } from '../../core/i18n/i18n';
import { Project } from '../../core/models';
import { load } from '../../shared/load';
import { Loading, PageHeader, StatusBadge } from '../../shared/ui';

@Component({
  selector: 'app-my-investments',
  imports: [RouterLink, PageHeader, Loading, StatusBadge, TranslatePipe, MoneyPipe],
  template: `
    <app-page-header icon="chart" [title]="'Meus investimentos' | t" back="/investimentos" />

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
                    @if (project.status === 'draft') {
                      <a routerLink="/investimentos/submeter" [queryParams]="{ id: project.id }">
                        {{ 'Continuar' | t }}
                      </a>
                      ·
                      <button type="button" class="link-btn" (click)="remove(project)">
                        {{ 'Eliminar' | t }}
                      </button>
                    } @else {
                      <a [routerLink]="['/investimentos', project.id]">{{ 'Abrir' | t }}</a>
                      @if (project.status === 'changes_requested') {
                        ·
                        <a routerLink="/investimentos/submeter" [queryParams]="{ id: project.id }">
                          {{ 'Corrigir' | t }}
                        </a>
                      }
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p class="empty">{{ 'Ainda não tem projectos.' | t }}</p>
      }
      <p class="actions">
        <a class="btn btn-primary" routerLink="/investimentos/submeter">{{ 'Submeter projecto' | t }}</a>
      </p>
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .actions {
      margin-top: 24px;
    }
  `,
})
export class MyInvestments {
  private readonly repo = inject(ProjectRepository);
  private readonly session = inject(Session);
  private readonly i18n = inject(I18n);
  protected readonly typeLabel = PROJECT_TYPE_LABEL;
  protected readonly projects = load(() => this.repo.listByEntity(this.session.entity()!.id));

  protected async remove(project: Project): Promise<void> {
    const title = project.details.title || this.i18n.t('Sem título');
    if (!confirm(this.i18n.t('Eliminar o rascunho "{title}"?', { title }))) return;
    await this.repo.deleteDraft(project.id);
    await this.projects.reload();
  }
}
