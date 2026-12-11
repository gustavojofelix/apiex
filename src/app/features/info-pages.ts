import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../core/auth/session';
import { ContentRepository, ProjectRepository } from '../core/data/repositories';
import { I18N_PIPES } from '../core/i18n/i18n';
import { Icon } from '../shared/icon';
import { load } from '../shared/load';
import { Overlay } from '../shared/overlay';
import { Loading, PageHeader } from '../shared/ui';

@Component({
  selector: 'app-fees-info',
  imports: [PageHeader, Loading, ...I18N_PIPES],
  template: `
    <app-page-header icon="money" [title]="'Informações sobre taxas' | t" back="/taxas" />
    <p class="notice">
      {{ 'Valores ilustrativos. O pagamento através do portal ainda não está disponível.' | t }}
    </p>
    @if (fees.value(); as list) {
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'Serviço' | t }}</th>
              <th>{{ 'Valor' | t }}</th>
              <th>{{ 'Observações' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (fee of list; track fee.id) {
              <tr>
                <td class="wrap">{{ fee.service | loc }}</td>
                <td class="wrap">{{ fee.amount | loc }}</td>
                <td class="wrap">{{ fee.note | loc }}</td>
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
      max-width: 760px;
      margin-bottom: 20px;
    }
  `,
})
export class FeesInfo {
  private readonly content = inject(ContentRepository);
  protected readonly fees = load(() => this.content.fees());
}

@Component({
  selector: 'app-help',
  imports: [Icon, PageHeader, Loading, ...I18N_PIPES],
  template: `
    <app-page-header icon="help" [title]="'Ajuda' | t" />
    <h2 class="section-title">{{ 'Perguntas frequentes' | t }}</h2>
    @if (faqs.value(); as list) {
      @for (faq of list; track faq.id) {
        <details class="card">
          <summary>{{ faq.question | loc }}<app-icon name="expand" [size]="20" /></summary>
          <p>{{ faq.answer | loc }}</p>
        </details>
      }
    } @else {
      <app-loading />
    }
  `,
  styles: `
    details {
      max-width: 800px;
      margin-bottom: 10px;
      padding: 0;
    }
    summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 16px 18px;
      font-weight: 600;
      list-style: none;
      cursor: pointer;
    }
    summary::-webkit-details-marker {
      display: none;
    }
    summary app-icon {
      color: var(--muted);
      transition: transform 0.2s;
    }
    details[open] summary {
      color: var(--red);
    }
    details[open] summary app-icon {
      transform: rotate(180deg);
    }
    p {
      padding: 0 18px 18px;
      color: var(--ink-2);
    }
  `,
})
export class Help {
  private readonly content = inject(ContentRepository);
  protected readonly faqs = load(() => this.content.faqs());
}

/** Every file the entity has sent: the registration proof and each project's documents. */
@Component({
  selector: 'app-documents',
  imports: [RouterLink, PageHeader, Loading, Icon, ...I18N_PIPES],
  template: `
    <app-page-header icon="folder" [title]="'Documentos' | t" />
    @if (documents.value(); as list) {
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'Ficheiro' | t }}</th>
              <th>{{ 'Categoria' | t }}</th>
              <th>{{ 'Origem' | t }}</th>
              <th>{{ 'Enviado em' | t }}</th>
              <th><span class="sr-only">{{ 'Acções' | t }}</span></th>
            </tr>
          </thead>
          <tbody>
            @for (document of list; track $index) {
              <tr>
                <td>
                  <button type="button" class="file" (click)="overlay.preview(document.file)">
                    <app-icon name="file" [size]="18" />{{ document.name }}
                  </button>
                </td>
                <td class="wrap">{{ document.category | t }}</td>
                <td class="wrap">
                  @if (document.projectId) {
                    <a [routerLink]="document.link" [queryParams]="document.query">{{ document.origin }}</a>
                  } @else {
                    {{ document.origin | t }}
                  }
                </td>
                <td>{{ document.uploadedAt | localDate: 'medium' }}</td>
                <td>
                  <div class="actions-cell">
                    <button type="button" class="btn btn-soft btn-sm" (click)="overlay.preview(document.file)">
                      <app-icon name="eye" [size]="16" />{{ 'Visualizar' | t }}
                    </button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="empty">{{ 'Sem documentos.' | t }}</td>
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
    .file {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 0;
      border: 0;
      background: none;
      font-weight: 600;
      cursor: pointer;
    }
    .file:hover {
      color: var(--red);
    }
    .file app-icon {
      color: var(--red);
    }
  `,
})
export class Documents {
  private readonly projects = inject(ProjectRepository);
  protected readonly overlay = inject(Overlay);
  private readonly session = inject(Session);

  protected readonly documents = load(async () => {
    const entity = this.session.entity()!;
    const projects = await this.projects.listByEntity(entity.id);
    const fromProjects = projects.flatMap((project) =>
      project.documents.map((document) => ({
        file: document.file,
        name: document.file.name,
        uploadedAt: document.file.uploadedAt,
        category: document.category,
        origin: project.details.title,
        projectId: project.id,
        // Drafts open in the wizard; submitted projects in the detail page.
        link: project.status === 'draft' ? '/investimentos/submeter' : `/investimentos/${project.id}`,
        query: project.status === 'draft' ? { id: project.id } : {},
      })),
    );
    const proof = entity.proofDocument
      ? [
          {
            file: entity.proofDocument,
            name: entity.proofDocument.name,
            uploadedAt: entity.proofDocument.uploadedAt,
            category: 'Documento comprovativo da entidade',
            origin: 'Registo de entidade',
            projectId: '',
            link: '',
            query: {},
          },
        ]
      : [];
    return [...proof, ...fromProjects];
  });
}
