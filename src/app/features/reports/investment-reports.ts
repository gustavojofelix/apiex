import { Component, computed, inject, input } from '@angular/core';
import { Session } from '../../core/auth/session';
import { DeclarationRepository, ProjectRepository } from '../../core/data/repositories';
import { TranslatePipe, UsdPipe } from '../../core/i18n/i18n';
import { load } from '../../shared/load';
import { Loading, PageHeader } from '../../shared/ui';

interface YearTotal {
  year: number;
  total: number;
}

/** Sums amounts per year and fills the gaps, so the axis is continuous. */
function byYear(entries: YearTotal[]): YearTotal[] {
  if (!entries.length) return [];
  const totals = new Map<number, number>();
  for (const { year, total } of entries) totals.set(year, (totals.get(year) ?? 0) + total);
  const years = [...totals.keys()];
  const result: YearTotal[] = [];
  for (let year = Math.min(...years); year <= Math.max(...years); year++) {
    result.push({ year, total: totals.get(year) ?? 0 });
  }
  return result;
}

/** Single-series bar chart: one bar per year, value shown on hover or focus, table below. */
@Component({
  selector: 'app-year-chart',
  imports: [TranslatePipe, UsdPipe],
  template: `
    <section class="card">
      <h2>{{ title() }}</h2>
      <p class="total">{{ total() | usd }}</p>

      @if (data().length) {
        <ol class="plot" [attr.aria-label]="title()">
          @for (point of data(); track point.year) {
            <li tabindex="0">
              <span class="value">{{ point.total | usd }}</span>
              <span class="bar" [style.height.%]="(point.total / max()) * 100"></span>
              <span class="year">{{ point.year }}</span>
            </li>
          }
        </ol>
        <details>
          <summary>{{ 'Ver valores em tabela' | t }}</summary>
          <table class="table">
            <thead>
              <tr>
                <th>{{ 'Ano' | t }}</th>
                <th class="num">US$</th>
              </tr>
            </thead>
            <tbody>
              @for (point of data(); track point.year) {
                <tr>
                  <td>{{ point.year }}</td>
                  <td class="num">{{ point.total | usd }}</td>
                </tr>
              }
            </tbody>
          </table>
        </details>
      } @else {
        <p class="muted">{{ 'Sem dados.' | t }}</p>
      }
    </section>
  `,
  styles: `
    h2 {
      font-size: 14px;
      font-weight: 500;
      color: var(--muted);
    }
    .total {
      font-size: 28px;
      font-weight: 700;
    }
    .plot {
      display: flex;
      align-items: flex-end;
      gap: 2px;
      height: 200px;
      margin: 28px 0 0;
      padding: 0;
      border-bottom: 1px solid var(--line);
      list-style: none;
    }
    li {
      position: relative;
      display: flex;
      flex: 1;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      height: 100%;
      min-width: 0;
    }
    .bar {
      width: min(28px, 70%);
      min-height: 1px;
      border-radius: 4px 4px 0 0;
      background: #3a4050;
      transition: background-color 0.15s;
    }
    li:hover .bar,
    li:focus .bar {
      background: var(--red);
    }
    .year {
      position: absolute;
      top: 100%;
      margin-top: 6px;
      font-size: 12px;
      color: var(--muted);
    }
    .value {
      display: none;
      position: absolute;
      top: -24px;
      z-index: 1;
      padding: 2px 8px;
      border-radius: 6px;
      background: var(--ink);
      color: var(--white);
      font-size: 12px;
      white-space: nowrap;
    }
    li:hover .value,
    li:focus .value {
      display: block;
    }
    details {
      margin-top: 36px;
      font-size: 14px;
    }
    summary {
      cursor: pointer;
    }
    table {
      max-width: 320px;
    }
  `,
})
export class YearChart {
  readonly title = input.required<string>();
  readonly data = input.required<YearTotal[]>();
  protected readonly total = computed(() => this.data().reduce((sum, p) => sum + p.total, 0));
  protected readonly max = computed(() => Math.max(1, ...this.data().map((p) => p.total)));
}

@Component({
  selector: 'app-investment-reports',
  imports: [PageHeader, Loading, YearChart, TranslatePipe],
  template: `
    <app-page-header icon="report" [title]="'Relatórios de investimentos' | t" back="/relatorios" />
    @if (data.value(); as d) {
      <p class="muted note">
        {{ 'Valores em dólares, convertidos ao câmbio de referência do dia em que foram registados.' | t }}
      </p>
      <div class="charts">
        <app-year-chart [title]="'Total de investimento aprovado, por ano de aprovação' | t" [data]="d.approved" />
        <app-year-chart [title]="'Total de investimento realizado, por ano declarado' | t" [data]="d.realised" />
      </div>
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .note {
      max-width: 640px;
      margin-bottom: 16px;
      font-size: 13px;
    }
    .charts {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 20px;
    }
  `,
})
export class InvestmentReports {
  private readonly projects = inject(ProjectRepository);
  private readonly declarations = inject(DeclarationRepository);
  private readonly session = inject(Session);

  protected readonly data = load(async () => {
    const entityId = this.session.entity()!.id;
    const [projects, declarations] = await Promise.all([
      this.projects.listByEntity(entityId),
      this.declarations.listByEntity(entityId),
    ]);
    const approved = projects.flatMap((project) => {
      const approval = project.history.find((event) => event.type === 'approved');
      return project.status === 'approved' && approval
        ? [{ year: new Date(approval.at).getFullYear(), total: project.details.investmentUsd ?? 0 }]
        : [];
    });
    const realised = declarations.map((d) => ({ year: d.year, total: d.realisedUsd }));
    return { approved: byYear(approved), realised: byYear(realised) };
  });
}
