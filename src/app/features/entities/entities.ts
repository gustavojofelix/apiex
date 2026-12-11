import { Component, computed, inject, signal } from '@angular/core';
import { SECTORS } from '../../core/catalog';
import { EntityRepository } from '../../core/data/repositories';
import { CountryPipe, TranslatePipe } from '../../core/i18n/i18n';
import { load } from '../../shared/load';
import { Loading, PageHeader } from '../../shared/ui';

/** Directory of approved entities, filterable by name and sector. */
@Component({
  selector: 'app-entities',
  imports: [PageHeader, Loading, TranslatePipe, CountryPipe],
  template: `
    <app-page-header icon="business" [title]="'Entidades' | t" />

    <div class="filter-bar">
      <label class="field">
        <span class="field-label">{{ 'Procurar por nome' | t }}</span>
        <input #name class="input" type="search" (input)="query.set(name.value)" />
      </label>
      <label class="field">
        <span class="field-label">{{ 'Sector de actividade' | t }}</span>
        <select #sector class="input" (change)="sectorFilter.set(sector.value)">
          <option value="">{{ 'Todos' | t }}</option>
          @for (option of sectors; track option) {
            <option [value]="option">{{ option | t }}</option>
          }
        </select>
      </label>
    </div>

    @if (entities.value()) {
      <ul>
        @for (entity of filtered(); track entity.id) {
          <li class="card lift">
            <span class="icon-tile dark" aria-hidden="true">{{ entity.name.slice(0, 1) }}</span>
            <strong>{{ entity.name }}</strong>
            <span class="sector">{{ entity.sector | t }}</span>
            <span class="muted">
              {{ entity.city }}@if (entity.province) {, {{ entity.province }}} · {{ entity.country | country }}
            </span>
            <span class="contact">
              <a [href]="'mailto:' + entity.email">{{ entity.email }}</a>
              @if (entity.phone) {
                · {{ entity.phone }}
              }
            </span>
          </li>
        } @empty {
          <li class="empty">{{ 'Nenhuma entidade encontrada.' | t }}</li>
        }
      </ul>
    } @else {
      <app-loading />
    }
  `,
  styles: `
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 14px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li.card {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
      padding: 18px;
      font-size: 13.5px;
    }
    .icon-tile {
      margin-bottom: 8px;
      font-size: 18px;
      font-weight: 700;
    }
    strong {
      font-size: 15.5px;
    }
    .sector {
      padding: 2px 10px;
      border-radius: 999px;
      background: var(--surface);
      font-size: 12px;
      font-weight: 600;
    }
    .contact {
      margin-top: 6px;
      overflow-wrap: anywhere;
    }
    .empty {
      grid-column: 1 / -1;
    }
  `,
})
export class Entities {
  private readonly repo = inject(EntityRepository);
  protected readonly sectors = SECTORS;
  protected readonly query = signal('');
  protected readonly sectorFilter = signal('');
  protected readonly entities = load(() => this.repo.listDirectory());

  protected readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    const sector = this.sectorFilter();
    return (this.entities.value() ?? []).filter(
      (e) => (!sector || e.sector === sector) && (!query || e.name.toLowerCase().includes(query)),
    );
  });
}
