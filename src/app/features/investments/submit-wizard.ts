import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Session } from '../../core/auth/session';
import {
  COUNTRY_CODES,
  LEGAL_FORMS,
  PROJECT_TYPES,
  PROVINCES,
  REGIMES,
  REQUIRED_DOCUMENTS,
  SECTORS,
} from '../../core/catalog';
import { DataError, ProjectRepository } from '../../core/data/repositories';
import { CountryPipe, TranslatePipe } from '../../core/i18n/i18n';
import { Project, ProjectDocument, ProjectType, Proponent } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Field, FileInput, Loading, PageHeader } from '../../shared/ui';

const STEPS = ['Representante', 'Empresa', 'Projecto', 'Documentos'];

const isProjectType = (value: string | null): value is ProjectType =>
  PROJECT_TYPES.some((type) => type.value === value);

/** Four-step project submission. Every step change saves the draft. */
@Component({
  selector: 'app-submit-wizard',
  imports: [ReactiveFormsModule, Field, FileInput, Icon, Loading, PageHeader, TranslatePipe, CountryPipe],
  templateUrl: './submit-wizard.html',
  styleUrl: './submit-wizard.scss',
})
export class SubmitWizard {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly projects = inject(ProjectRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly session = inject(Session);

  protected readonly steps = STEPS;
  protected readonly countries = COUNTRY_CODES;
  protected readonly provinces = PROVINCES;
  protected readonly sectors = SECTORS;
  protected readonly regimes = REGIMES;
  protected readonly legalForms = LEGAL_FORMS;
  protected readonly projectTypes = PROJECT_TYPES;
  protected readonly requiredDocuments = REQUIRED_DOCUMENTS;

  protected readonly step = signal(0);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly saved = signal(false);
  protected readonly documents = signal<ProjectDocument[]>([]);
  private draftId: string | undefined;

  protected readonly form = this.fb.group({
    representative: this.fb.group({
      fullName: ['', Validators.required],
      profession: [''],
      company: [''],
      country: ['MZ', Validators.required],
      province: [''],
      city: ['', Validators.required],
      address: [''],
      number: [''],
      neighbourhood: [''],
      email: ['', [Validators.required, Validators.email]],
      phone: [''],
      mobile: ['', Validators.required],
    }),
    company: this.fb.group({
      name: ['', Validators.required],
      taxId: ['', Validators.required],
      legalForm: ['', Validators.required],
      registrationNumber: [''],
      country: ['MZ', Validators.required],
      province: [''],
      city: ['', Validators.required],
      address: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', Validators.required],
    }),
    details: this.fb.group({
      title: ['', Validators.required],
      type: ['investment' as ProjectType, Validators.required],
      sector: ['', Validators.required],
      regime: ['', Validators.required],
      country: ['MZ', Validators.required],
      province: ['', Validators.required],
      city: ['', Validators.required],
      latitude: new FormControl<number | null>(null, [Validators.min(-90), Validators.max(90)]),
      longitude: new FormControl<number | null>(null, [Validators.min(-180), Validators.max(180)]),
      landLegalStatus: [''],
      areaM2: new FormControl<number | null>(null, Validators.min(0)),
      mainActivity: ['', Validators.required],
      complementaryActivities: [''],
      investmentUsd: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
      jobs: new FormControl<number | null>(null, Validators.min(0)),
      proponents: this.fb.array([this.proponentGroup()]),
    }),
  });

  private readonly groups = [
    this.form.controls.representative,
    this.form.controls.company,
    this.form.controls.details,
  ];

  protected readonly repCountry = this.watch(this.form.controls.representative.controls.country);
  protected readonly companyCountry = this.watch(this.form.controls.company.controls.country);
  protected readonly projectCountry = this.watch(this.form.controls.details.controls.country);
  protected readonly projectType = this.watch(this.form.controls.details.controls.type);

  protected readonly missingDocuments = computed(() => {
    const sent = new Set(this.documents().map((d) => d.category));
    return REQUIRED_DOCUMENTS.filter((category) => !sent.has(category));
  });

  protected get proponents() {
    return this.form.controls.details.controls.proponents;
  }

  constructor() {
    void this.init();
  }

  protected fileNameFor(category: string): string {
    return this.documents().find((d) => d.category === category)?.file.name ?? '';
  }

  protected addProponent(): void {
    this.proponents.push(this.proponentGroup());
  }

  protected removeProponent(index: number): void {
    this.proponents.removeAt(index);
  }

  protected async addDocument(category: string, file: File): Promise<void> {
    const ref = await this.projects.uploadDocument(file);
    this.documents.update((list) => [
      ...list.filter((d) => d.category !== category),
      { category, file: ref },
    ]);
  }

  protected back(): void {
    this.error.set('');
    this.step.update((s) => Math.max(0, s - 1));
  }

  protected async next(): Promise<void> {
    const group = this.groups[this.step()];
    group.markAllAsTouched();
    if (group.invalid) {
      this.error.set('Corrija os campos assinalados antes de continuar.');
      return;
    }
    if (await this.save(this.step() + 1)) {
      this.step.update((s) => s + 1);
      window.scrollTo({ top: 0 });
    }
  }

  protected async saveDraft(): Promise<void> {
    if (await this.save(this.step())) this.saved.set(true);
  }

  protected async submit(): Promise<void> {
    if (this.missingDocuments().length) {
      this.error.set('Carregue todos os documentos exigidos antes de enviar.');
      return;
    }
    const invalid = this.groups.findIndex((group) => group.invalid);
    if (invalid >= 0) {
      this.groups[invalid].markAllAsTouched();
      this.step.set(invalid);
      this.error.set('Corrija os campos assinalados antes de continuar.');
      return;
    }
    if (!(await this.save(3)) || !this.draftId) return;
    await this.run(async () => {
      const project = await this.projects.submit(this.draftId!, this.session.user()!.name);
      await this.router.navigate(['/investimentos', project.id]);
    });
  }

  /** Saves the draft; returns false (with the error shown) if it failed. */
  private save(step: number): Promise<boolean> {
    return this.run(async () => {
      const project = await this.projects.saveDraft({
        id: this.draftId,
        entityId: this.session.entity()!.id,
        step,
        ...this.form.getRawValue(),
        documents: this.documents(),
      });
      if (!this.draftId) {
        this.draftId = project.id;
        // Keep the draft id in the URL so a reload resumes it.
        await this.router.navigate([], { queryParams: { id: project.id }, replaceUrl: true });
      }
    });
  }

  private async run(action: () => Promise<void>): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    this.error.set('');
    this.saved.set(false);
    try {
      await action();
      return true;
    } catch (error) {
      this.error.set(
        error instanceof DataError ? error.message : 'Não foi possível guardar. Tente novamente.',
      );
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  private async init(): Promise<void> {
    const params = this.route.snapshot.queryParamMap;
    const id = params.get('id');
    const draft = id ? await this.projects.get(id) : null;
    if (draft && draft.status === 'draft' && draft.entityId === this.session.entity()?.id) {
      this.resume(draft);
    } else {
      this.prefill(params.get('tipo'));
    }
    this.loading.set(false);
  }

  private resume(draft: Project): void {
    this.draftId = draft.id;
    this.proponents.clear();
    for (const _ of draft.details.proponents) this.proponents.push(this.proponentGroup());
    this.form.patchValue(draft);
    this.documents.set(draft.documents);
    this.step.set(Math.min(draft.step, STEPS.length - 1));
  }

  /** A new project starts with what is already known about the user and the entity. */
  private prefill(type: string | null): void {
    const user = this.session.user();
    const entity = this.session.entity();
    if (isProjectType(type)) this.form.controls.details.controls.type.setValue(type);
    if (user) {
      this.form.controls.representative.patchValue({
        fullName: user.name,
        email: user.email,
        mobile: user.phone,
        company: entity?.name ?? '',
      });
    }
    if (entity) {
      this.form.controls.company.patchValue({
        name: entity.name,
        taxId: entity.taxId,
        country: entity.country,
        province: entity.province,
        city: entity.city,
        address: entity.address,
        email: entity.email,
        phone: entity.phone,
      });
    }
  }

  private proponentGroup(value?: Proponent) {
    return this.fb.group({
      name: [value?.name ?? '', Validators.required],
      nationality: [value?.nationality ?? 'MZ', Validators.required],
      sharePct: new FormControl<number | null>(value?.sharePct ?? null, [
        Validators.min(0),
        Validators.max(100),
      ]),
    });
  }

  private watch<T>(control: FormControl<T>) {
    return toSignal(control.valueChanges, { initialValue: control.value });
  }
}
