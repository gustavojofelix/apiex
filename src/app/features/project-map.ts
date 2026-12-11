import { Component, computed, inject, signal } from '@angular/core';
import { PROJECT_TYPES, PROVINCES, SECTORS } from '../core/catalog';
import { ProjectRepository } from '../core/data/repositories';
import { I18N_PIPES, I18n } from '../core/i18n/i18n';
import { Icon } from '../shared/icon';
import { load } from '../shared/load';
import { GeoPoint, MzMap } from '../shared/mz-map';
import { Loading, PageHeader } from '../shared/ui';

type Metric = 'count' | 'investmentUsd' | 'jobs';

const METRICS: { value: Metric; label: string }[] = [
  { value: 'count', label: 'Número de projectos' },
  { value: 'investmentUsd', label: 'Investimento aprovado (US$)' },
  { value: 'jobs', label: 'Postos de trabalho previstos' },
];

/** Approved projects on the map of Mozambique, by province and period. */
@Component({
  selector: 'app-project-map',
  imports: [Icon, PageHeader, Loading, MzMap, ...I18N_PIPES],
  template: `
    <app-page-header icon="map" [title]="'Mapa de projectos aprovados' | t" />

    @if (data.value(); as d) {
      <div class="filter-bar">
        <label class="field">
          <span class="field-label">{{ 'De' | t }}</span>
          <select #from class="input" [value]="fromYear()" (change)="fromYear.set(+from.value)">
            @for (year of d.years; track year) {
              <option [value]="year" [selected]="year === fromYear()">{{ year }}</option>
            }
          </select>
        </label>
        <label class="field">
          <span class="field-label">{{ 'Até' | t }}</span>
          <select #to class="input" [value]="toYear()" (change)="toYear.set(+to.value)">
            @for (year of d.years; track year) {
              <option [value]="year" [selected]="year === toYear()">{{ year }}</option>
            }
          </select>
        </label>
        <label class="field">
          <span class="field-label">{{ 'Sector de actividade' | t }}</span>
          <select #sectorBox class="input" (change)="sector.set(sectorBox.value)">
            <option value="">{{ 'Todos' | t }}</option>
            @for (option of sectors; track option) {
              <option [value]="option">{{ option | t }}</option>
            }
          </select>
        </label>
        <label class="field">
          <span class="field-label">{{ 'Tipo de projecto' | t }}</span>
          <select #typeBox class="input" (change)="type.set(typeBox.value)">
            <option value="">{{ 'Todos' | t }}</option>
            @for (option of types; track option.value) {
              <option [value]="option.value">{{ option.label | t }}</option>
            }
          </select>
        </label>
        <label class="field">
          <span class="field-label">{{ 'Mostrar no mapa' | t }}</span>
          <select #metricBox class="input" (change)="metric.set($any(metricBox.value))">
            @for (option of metrics; track option.value) {
              <option [value]="option.value">{{ option.label | t }}</option>
            }
          </select>
        </label>
      </div>

      @let total = totals();
      <ul class="stats">
        <li>
          <div class="stat">
            <span class="icon-tile green"><app-icon name="check-circle" /></span>
            <span class="stat-text"><strong>{{ total.count | num }}</strong><span class="stat-label">{{ 'Projectos aprovados' | t }}</span></span>
          </div>
        </li>
        <li>
          <div class="stat">
            <span class="icon-tile "><app-icon name="money" /></span>
            <span class="stat-text"><strong>{{ total.investmentUsd | usd }}</strong><span class="stat-label">{{ 'Investimento aprovado' | t }}</span></span>
          </div>
        </li>
        <li>
          <div class="stat">
            <span class="icon-tile blue"><app-icon name="group" /></span>
            <span class="stat-text"><strong>{{ total.jobs | num }}</strong><span class="stat-label">{{ 'Postos de trabalho previstos' | t }}</span></span>
          </div>
        </li>
      </ul>

      <div class="layout">
        <section class="map card">
          <h2>{{ metricLabel() | t }} · {{ fromYear() }}–{{ toYear() }}</h2>
          <app-mz-map
            [values]="values()"
            [format]="format()"
            [points]="points()"
            [selected]="selected()"
            (provinceClick)="toggle($event)"
          />
          <p class="muted small">
            {{ 'Os pontos marcam os projectos com localização registada. Clique numa província para ver o detalhe.' | t }}
          </p>
        </section>

        <section class="side">
          <h2>{{ 'Por província' | t }}</h2>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>{{ 'Província' | t }}</th>
                  <th class="num">{{ 'Projectos' | t }}</th>
                  <th class="num">{{ 'Investimento' | t }}</th>
                  <th class="num">{{ 'Postos de trabalho' | t }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track row.province) {
                  <tr [class.selected]="row.province === selected()">
                    <td>
                      <button type="button" class="prov" (click)="toggle(row.province)">
                        {{ row.province }}
                      </button>
                    </td>
                    <td class="num">{{ row.count | num }}</td>
                    <td class="num">{{ row.investmentUsd | usd }}</td>
                    <td class="num">{{ row.jobs | num }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          @if (selected(); as province) {
            <h2 class="detail">{{ province }} · {{ 'por sector' | t }}</h2>
            @if (bySector().length) {
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>{{ 'Sector de actividade' | t }}</th>
                      <th class="num">{{ 'Projectos' | t }}</th>
                      <th class="num">{{ 'Investimento' | t }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (row of bySector(); track row.sector) {
                      <tr>
                        <td class="wrap">{{ row.sector | t }}</td>
                        <td class="num">{{ row.count | num }}</td>
                        <td class="num">{{ row.investmentUsd | usd }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="muted">{{ 'Sem projectos aprovados nesta província com os filtros escolhidos.' | t }}</p>
            }
          }
        </section>
      </div>
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .stats {
      margin-bottom: 20px;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(260px, 400px) minmax(0, 1fr);
      gap: 20px;
      align-items: start;
    }
    h2 {
      margin-bottom: 12px;
      font-size: 16px;
      font-weight: 600;
    }
    .detail {
      margin-top: 24px;
    }
    .small {
      margin-top: 8px;
      font-size: 12px;
    }
    tr.selected td {
      background: var(--red-tint) !important;
      font-weight: 600;
    }
    .prov {
      padding: 0;
      border: 0;
      background: none;
      font-weight: 600;
      cursor: pointer;
    }
    .prov:hover {
      color: var(--red);
    }
    @media (max-width: 900px) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
      .map {
        max-width: 420px;
      }
    }
  `,
})
export class ProjectMap {
  private readonly projects = inject(ProjectRepository);
  private readonly i18n = inject(I18n);

  protected readonly sectors = SECTORS;
  protected readonly types = PROJECT_TYPES;
  protected readonly metrics = METRICS;

  protected readonly fromYear = signal(0);
  protected readonly toYear = signal(9999);
  protected readonly sector = signal('');
  protected readonly type = signal('');
  protected readonly metric = signal<Metric>('count');
  protected readonly selected = signal<string | null>(null);

  protected readonly data = load(async () => {
    const projects = await this.projects.listApproved();
    const all = projects.map((p) => new Date(p.approvedAt).getFullYear());
    const last = new Date().getFullYear();
    const first = Math.min(last, ...all);
    const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);
    this.fromYear.set(first);
    this.toYear.set(last);
    return { projects, years };
  });

  protected readonly metricLabel = computed(() => METRICS.find((m) => m.value === this.metric())!.label);

  protected readonly filtered = computed(() => {
    const [from, to, sector, type] = [this.fromYear(), this.toYear(), this.sector(), this.type()];
    return (this.data.value()?.projects ?? []).filter((p) => {
      const year = new Date(p.approvedAt).getFullYear();
      return year >= from && year <= to && (!sector || p.sector === sector) && (!type || p.type === type);
    });
  });

  protected readonly rows = computed(() =>
    PROVINCES.map((province) => {
      const projects = this.filtered().filter((p) => p.province === province);
      return {
        province,
        count: projects.length,
        investmentUsd: projects.reduce((sum, p) => sum + p.investmentUsd, 0),
        jobs: projects.reduce((sum, p) => sum + p.jobs, 0),
      };
    }).sort((a, b) => b[this.metric()] - a[this.metric()] || a.province.localeCompare(b.province, 'pt')),
  );

  protected readonly totals = computed(() => ({
    count: this.filtered().length,
    investmentUsd: this.filtered().reduce((sum, p) => sum + p.investmentUsd, 0),
    jobs: this.filtered().reduce((sum, p) => sum + p.jobs, 0),
  }));

  protected readonly values = computed(() =>
    Object.fromEntries(this.rows().map((row) => [row.province, row[this.metric()]])),
  );

  protected readonly format = computed(() => {
    const metric = this.metric();
    this.i18n.lang();
    return (value: number) => (metric === 'investmentUsd' ? this.i18n.usd(value) : this.i18n.number(value));
  });

  protected readonly points = computed<GeoPoint[]>(() =>
    this.filtered().flatMap((p) =>
      p.latitude != null && p.longitude != null ? [{ latitude: p.latitude, longitude: p.longitude }] : [],
    ),
  );

  protected readonly bySector = computed(() => {
    const totals = new Map<string, { sector: string; count: number; investmentUsd: number }>();
    for (const project of this.filtered()) {
      if (project.province !== this.selected()) continue;
      const row = totals.get(project.sector) ?? { sector: project.sector, count: 0, investmentUsd: 0 };
      row.count++;
      row.investmentUsd += project.investmentUsd;
      totals.set(project.sector, row);
    }
    return [...totals.values()].sort((a, b) => b.investmentUsd - a.investmentUsd);
  });

  protected toggle(province: string): void {
    this.selected.update((current) => (current === province ? null : province));
  }
}
