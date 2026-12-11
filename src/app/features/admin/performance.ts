import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthRepository, ProjectRepository } from '../../core/data/repositories';
import { I18N_PIPES } from '../../core/i18n/i18n';
import { ProjectTiming, averageOf, projectTiming, technicianStats } from '../../core/performance';
import { Icon } from '../../shared/icon';
import { load } from '../../shared/load';
import { Loading, PageHeader, StatusBadge } from '../../shared/ui';

/**
 * Supervisor's audit of the review work: how long each project took and how
 * each technician is doing, computed from the projects' audit trail.
 */
@Component({
  selector: 'app-admin-performance',
  imports: [RouterLink, Icon, PageHeader, Loading, StatusBadge, ...I18N_PIPES],
  template: `
    <app-page-header icon="timer" [title]="'Desempenho' | t" />

    @if (data.value(); as d) {
      <label class="field period">
        <span class="field-label">{{ 'Período (ano da submissão)' | t }}</span>
        <select #period class="input" (change)="year.set(period.value)">
          <option value="">{{ 'Todos os anos' | t }}</option>
          @for (option of d.years; track option) {
            <option [value]="option">{{ option }}</option>
          }
        </select>
      </label>

      @let s = summary();
      <ul class="stats">
        <li>
          <div class="stat">
            <span class="icon-tile green"><app-icon name="check-circle" /></span>
            <span class="stat-text"><strong>{{ s.decided }}</strong><span class="stat-label">{{ 'Projectos decididos' | t }}</span></span>
          </div>
        </li>
        <li>
          <div class="stat">
            <span class="icon-tile amber"><app-icon name="person-add" /></span>
            <span class="stat-text"><strong>{{ s.toAssign | num: 1 }} <small>{{ 'dias' | t }}</small></strong><span class="stat-label">{{ 'Tempo médio até à atribuição' | t }}</span></span>
          </div>
        </li>
        <li>
          <div class="stat">
            <span class="icon-tile blue"><app-icon name="timer" /></span>
            <span class="stat-text"><strong>{{ s.review | num: 1 }} <small>{{ 'dias' | t }}</small></strong><span class="stat-label">{{ 'Tempo médio de análise' | t }}</span></span>
          </div>
        </li>
        <li>
          <div class="stat">
            <span class="icon-tile purple"><app-icon name="undo" /></span>
            <span class="stat-text"><strong>{{ s.investor | num: 1 }} <small>{{ 'dias' | t }}</small></strong><span class="stat-label">{{ 'Tempo médio à espera do investidor' | t }}</span></span>
          </div>
        </li>
      </ul>
      <p class="muted note">
        {{
          'Dias de calendário. O tempo de análise conta desde a atribuição ao técnico até à decisão e exclui os períodos em que o projecto esteve com o investidor para correcções.'
            | t
        }}
      </p>

      <h2 class="section-title">{{ 'Por técnico' | t }}</h2>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'Técnico' | t }}</th>
              <th class="num">{{ 'Em aberto' | t }}</th>
              <th class="num">{{ 'Aprovados' | t }}</th>
              <th class="num">{{ 'Rejeitados' | t }}</th>
              <th class="num">{{ 'Dias até à 1.ª acção' | t }}</th>
              <th class="num">{{ 'Dias de análise (média)' | t }}</th>
              <th>
                <span class="sr-only">{{ 'Dias de análise (média)' | t }}</span>
              </th>
              <th class="num">{{ 'Rondas de correcção (média)' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of technicians(); track row.userId) {
              <tr>
                <td>{{ row.name }}</td>
                <td class="num">{{ row.open }}</td>
                <td class="num">{{ row.approved }}</td>
                <td class="num">{{ row.rejected }}</td>
                <td class="num">{{ row.avgFirstActionDays | num: 1 }}</td>
                <td class="num">{{ row.avgReviewDays | num: 1 }}</td>
                <td class="bar-cell" aria-hidden="true">
                  <span class="bar" [style.width.%]="((row.avgReviewDays ?? 0) / maxReview()) * 100"></span>
                </td>
                <td class="num">{{ row.avgRounds | num: 1 }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <h2 class="section-title">{{ 'Por projecto' | t }}</h2>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'Cód.' | t }}</th>
              <th>{{ 'Título do projecto' | t }}</th>
              <th>{{ 'Técnico' | t }}</th>
              <th>{{ 'Estado' | t }}</th>
              <th>{{ 'Submetido em' | t }}</th>
              <th>{{ 'Decidido em' | t }}</th>
              <th class="num">{{ 'Até à atribuição' | t }}</th>
              <th class="num">{{ 'Análise' | t }}</th>
              <th class="num">{{ 'Com o investidor' | t }}</th>
              <th class="num">{{ 'Total' | t }}</th>
              <th class="num">{{ 'Rondas' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (t of timings(); track t.projectId) {
              <tr>
                <td><span class="code">{{ t.code }}</span></td>
                <td class="wrap">
                  <a [routerLink]="['/admin/projectos', t.projectId]">{{ t.title }}</a>
                </td>
                <td>{{ t.assigneeId ? d.names.get(t.assigneeId) : '—' }}</td>
                <td><app-status [status]="t.status" /></td>
                <td>{{ t.submittedAt | localDate: 'medium' }}</td>
                <td>
                  @if (t.decidedAt) {
                    {{ t.decidedAt | localDate: 'medium' }}
                  } @else {
                    <span class="muted">{{ 'Em curso' | t }}</span>
                  }
                </td>
                <td class="num">{{ t.toAssignDays | num: 0 }}</td>
                <td class="num">{{ t.reviewDays | num: 0 }}</td>
                <td class="num">{{ t.investorDays | num: 0 }}</td>
                <td class="num">{{ t.totalDays | num: 0 }}</td>
                <td class="num">{{ t.rounds }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="11" class="empty">{{ 'Nenhum projecto encontrado.' | t }}</td>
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
    .period {
      max-width: 240px;
      margin-bottom: 20px;
    }
    .note {
      max-width: 760px;
      margin-top: 14px;
      font-size: 13px;
    }
    .bar-cell {
      width: 160px;
      min-width: 120px;
    }
    .bar {
      display: block;
      height: 10px;
      min-width: 2px;
      border-radius: 4px;
      background: #2370cd;
    }
  `,
})
export class AdminPerformance {
  private readonly projects = inject(ProjectRepository);
  private readonly auth = inject(AuthRepository);

  /** Year of submission to look at; empty for everything. */
  protected readonly year = signal('');

  protected readonly data = load(async () => {
    const [projects, staff] = await Promise.all([this.projects.listSubmitted(), this.auth.listStaff()]);
    const now = new Date().toISOString();
    const timings = projects
      .map((project) => projectTiming(project, now))
      .filter((timing): timing is ProjectTiming => timing !== null)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    return {
      timings,
      staff,
      names: new Map(staff.map((user) => [user.id, user.name])),
      years: [...new Set(timings.map((t) => t.submittedAt.slice(0, 4)))],
    };
  });

  protected readonly timings = computed(() => {
    const year = this.year();
    return (this.data.value()?.timings ?? []).filter((t) => !year || t.submittedAt.startsWith(year));
  });

  protected readonly technicians = computed(() =>
    technicianStats(this.timings(), this.data.value()?.staff ?? []),
  );

  protected readonly maxReview = computed(() =>
    Math.max(1, ...this.technicians().map((row) => row.avgReviewDays ?? 0)),
  );

  protected readonly summary = computed(() => {
    const decided = this.timings().filter((t) => t.decidedAt);
    return {
      decided: decided.length,
      toAssign: averageOf(decided.map((t) => t.toAssignDays)),
      review: averageOf(decided.map((t) => t.reviewDays)),
      investor: averageOf(decided.map((t) => t.investorDays)),
    };
  });
}
