import { Component, computed, inject, signal } from '@angular/core';
import { LIBRARY_CATEGORIES, LIBRARY_CATEGORY_LABEL } from '../core/catalog';
import { DEMO_MODE } from '../core/data/provide-data';
import { ContentRepository } from '../core/data/repositories';
import { I18N_PIPES, I18n } from '../core/i18n/i18n';
import { Icon } from '../shared/icon';
import { load } from '../shared/load';
import { Overlay } from '../shared/overlay';
import { Loading, PageHeader } from '../shared/ui';

/** Reference documents published by APIEX: laws, regulations, guides and forms. */
@Component({
  selector: 'app-library',
  imports: [PageHeader, Loading, Icon, ...I18N_PIPES],
  template: `
    <app-page-header icon="book" [title]="'Biblioteca' | t" />
    @if (demo) {
      <p class="notice">
        {{ 'Demonstração: os títulos são ilustrativos e os ficheiros não estão disponíveis para descarregar.' | t }}
      </p>
    }

    <div class="filter-bar">
      <label class="field">
        <span class="field-label">{{ 'Pesquisar' | t }}</span>
        <input #q class="input" type="search" (input)="query.set(q.value)" />
      </label>
      <label class="field">
        <span class="field-label">{{ 'Categoria' | t }}</span>
        <select #c class="input" (change)="category.set(c.value)">
          <option value="">{{ 'Todas' | t }}</option>
          @for (option of categories; track option) {
            <option [value]="option">{{ categoryLabel[option] | t }}</option>
          }
        </select>
      </label>
    </div>

    @if (documents.value()) {
      @for (group of groups(); track group.category) {
        <h2 class="section-title">{{ categoryLabel[group.category] | t }}</h2>
        <ul>
          @for (document of group.items; track document.id) {
            <li class="card lift">
              <span class="icon-tile"><app-icon name="file" /></span>
              <div>
                <strong>{{ document.title | loc }}</strong>
                <p>{{ document.description | loc }}</p>
                <small class="muted">
                  {{ document.year }}
                  @if (document.file; as file) {
                    · {{ file.name }} · {{ file.size / 1024 | num }} KB
                  }
                </small>
              </div>
              @if (document.file; as file) {
                <button type="button" class="btn btn-soft btn-sm" (click)="overlay.preview(file)">
                  <app-icon name="eye" [size]="15" />{{ 'Visualizar' | t }}
                </button>
              }
              @if (document.url) {
                <a class="btn btn-soft btn-sm" [href]="document.url" target="_blank" rel="noopener">
                  <app-icon name="open" [size]="15" />{{ 'Abrir' | t }}
                </a>
              }
            </li>
          }
        </ul>
      } @empty {
        <p class="empty">{{ 'Nada encontrado.' | t }}</p>
      }
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .notice {
      max-width: 860px;
      margin-bottom: 16px;
    }
    ul {
      display: grid;
      gap: 10px;
      max-width: 900px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 16px 18px;
    }
    li div {
      flex: 1;
      min-width: 0;
    }
    li p {
      margin: 2px 0;
      font-size: 14px;
      color: var(--ink-2);
    }
  `,
})
export class Library {
  private readonly content = inject(ContentRepository);
  private readonly i18n = inject(I18n);
  protected readonly overlay = inject(Overlay);

  protected readonly demo = DEMO_MODE;
  protected readonly categories = LIBRARY_CATEGORIES;
  protected readonly categoryLabel = LIBRARY_CATEGORY_LABEL;
  protected readonly query = signal('');
  protected readonly category = signal('');
  protected readonly documents = load(() => this.content.library());

  protected readonly groups = computed(() => {
    const q = this.query().trim().toLowerCase();
    const category = this.category();
    const matches = (this.documents.value() ?? []).filter(
      (d) =>
        (!category || d.category === category) &&
        (!q || `${this.i18n.pick(d.title)} ${this.i18n.pick(d.description)} ${d.year}`.toLowerCase().includes(q)),
    );
    return LIBRARY_CATEGORIES.map((c) => ({ category: c, items: matches.filter((d) => d.category === c) })).filter(
      (group) => group.items.length,
    );
  });
}
