import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Session } from '../../core/auth/session';
import { PROJECT_STAGES } from '../../core/catalog';
import { DataError, DeclarationRepository, ProjectRepository } from '../../core/data/repositories';
import { TranslatePipe, UsdPipe } from '../../core/i18n/i18n';
import { load } from '../../shared/load';
import { Field, Loading, PageHeader } from '../../shared/ui';

const THIS_YEAR = new Date().getFullYear();

@Component({
  selector: 'app-annual-declaration',
  imports: [ReactiveFormsModule, Field, Loading, PageHeader, TranslatePipe, UsdPipe],
  template: `
    <app-page-header icon="report" [title]="'Declaração anual de investimento' | t" back="/relatorios" />

    @if (data.value(); as d) {
      @if (d.projects.length) {
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="form-grid">
            <app-field class="span-2" [label]="'Projecto aprovado' | t" [control]="form.controls.projectId">
              <select class="input" formControlName="projectId">
                <option value="">{{ 'Seleccione' | t }}</option>
                @for (project of d.projects; track project.id) {
                  <option [value]="project.id">{{ project.code }} · {{ project.details.title }}</option>
                }
              </select>
            </app-field>
            <app-field [label]="'Ano a que respeita' | t" [control]="form.controls.year">
              <select class="input" formControlName="year">
                @for (year of years; track year) {
                  <option [ngValue]="year">{{ year }}</option>
                }
              </select>
            </app-field>
            <app-field [label]="'Estágio actual do projecto' | t" [control]="form.controls.stage">
              <select class="input" formControlName="stage">
                <option value="">{{ 'Seleccione' | t }}</option>
                @for (stage of stages; track stage) {
                  <option [value]="stage">{{ stage | t }}</option>
                }
              </select>
            </app-field>
            <app-field [label]="'Investimento realizado no ano (US$)' | t" [control]="form.controls.realisedUsd">
              <input class="input" type="number" min="0" formControlName="realisedUsd" />
            </app-field>
            <app-field [label]="'Postos de trabalho existentes' | t" [control]="form.controls.jobsCreated">
              <input class="input" type="number" min="0" formControlName="jobsCreated" />
            </app-field>
            <app-field class="span-2" [label]="'Observações' | t" [control]="form.controls.notes">
              <textarea class="input" formControlName="notes"></textarea>
            </app-field>
          </div>

          @if (error()) {
            <p class="notice error" role="alert">{{ error() | t }}</p>
          }
          @if (saved()) {
            <p class="notice ok" role="status">{{ 'Declaração entregue.' | t }}</p>
          }

          <div class="form-actions">
            <button class="btn btn-primary btn-wide" type="submit" [disabled]="busy()">
              {{ 'Entregar declaração' | t }}
            </button>
          </div>
        </form>
      } @else {
        <p class="notice">{{ 'A declaração anual só se aplica a projectos aprovados. Ainda não tem nenhum.' | t }}</p>
      }

      <h2 class="section-title">{{ 'Declarações entregues' | t }}</h2>
      @if (d.declarations.length) {
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>{{ 'Ano' | t }}</th>
                <th>{{ 'Projecto' | t }}</th>
                <th>{{ 'Estágio' | t }}</th>
                <th class="num">{{ 'Realizado US$' | t }}</th>
                <th class="num">{{ 'Postos de trabalho' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (declaration of d.declarations; track declaration.id) {
                <tr>
                  <td>{{ declaration.year }}</td>
                  <td class="wrap">{{ titles().get(declaration.projectId) }}</td>
                  <td>{{ declaration.stage | t }}</td>
                  <td class="num">{{ declaration.realisedUsd | usd }}</td>
                  <td class="num">{{ declaration.jobsCreated }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p class="muted">{{ 'Ainda não entregou declarações.' | t }}</p>
      }
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .notice {
      max-width: 760px;
      margin-top: 16px;
    }
  `,
})
export class AnnualDeclaration {
  private readonly projects = inject(ProjectRepository);
  private readonly declarations = inject(DeclarationRepository);
  private readonly session = inject(Session);

  protected readonly stages = PROJECT_STAGES;
  protected readonly years = Array.from({ length: 6 }, (_, i) => THIS_YEAR - i);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly saved = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    projectId: ['', Validators.required],
    year: [THIS_YEAR - 1, Validators.required],
    stage: ['', Validators.required],
    realisedUsd: new FormControl<number | null>(null, [Validators.required, Validators.min(0)]),
    jobsCreated: new FormControl<number | null>(null, [Validators.required, Validators.min(0)]),
    notes: [''],
  });

  protected readonly data = load(async () => {
    const entityId = this.session.entity()!.id;
    const [projects, declarations] = await Promise.all([
      this.projects.listByEntity(entityId),
      this.declarations.listByEntity(entityId),
    ]);
    return { projects: projects.filter((p) => p.status === 'approved'), declarations };
  });

  protected readonly titles = computed(
    () => new Map((this.data.value()?.projects ?? []).map((p) => [p.id, p.details.title])),
  );

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    this.saved.set(false);
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const value = this.form.getRawValue();
      await this.declarations.create({
        ...value,
        entityId: this.session.entity()!.id,
        realisedUsd: value.realisedUsd ?? 0,
        jobsCreated: value.jobsCreated ?? 0,
      });
      this.form.reset();
      this.saved.set(true);
      await this.data.reload();
    } catch (error) {
      this.error.set(error instanceof DataError ? error.message : 'Não foi possível guardar. Tente novamente.');
    } finally {
      this.busy.set(false);
    }
  }
}
