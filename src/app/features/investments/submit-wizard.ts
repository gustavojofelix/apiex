import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { debounceTime } from 'rxjs';
import { Session } from '../../core/auth/session';
import { COUNTRY_CODES, PROJECT_TYPES, PROVINCES, requiredDocuments } from '../../core/catalog';
import { DataError, MessageRepository, ProjectRepository } from '../../core/data/repositories';
import { I18N_PIPES, I18n } from '../../core/i18n/i18n';
import {
  Message,
  MessageAnchor,
  Project,
  ProjectDocument,
  ProjectDraft,
  ProjectType,
  Proponent,
} from '../../core/models';
import {
  FieldDef,
  PROJECT_SECTIONS,
  PROPONENTS_KEY,
  SectionDef,
  anchorStep,
  appliesTo,
  fieldKey,
} from '../../core/project-schema';
import { CommentThread } from '../../shared/comment-thread';
import { Icon } from '../../shared/icon';
import { GeoPoint, MzMap } from '../../shared/mz-map';
import { Overlay } from '../../shared/overlay';
import { Field, FileInput, Loading, PageHeader } from '../../shared/ui';
import { fieldValue } from './field-value';

const DOCUMENTS_STEP = PROJECT_SECTIONS.length;
const REVIEW_STEP = DOCUMENTS_STEP + 1;
const STEPS = [...PROJECT_SECTIONS.map((section) => section.step), 'Documentos', 'Revisão'];
const AUTOSAVE_MS = 1500;

const isProjectType = (value: string | null): value is ProjectType =>
  PROJECT_TYPES.some((type) => type.value === value);

/** When shares are given, they must add up to the whole project. */
const sharesAddUp: ValidatorFn = (array: AbstractControl): ValidationErrors | null => {
  const shares = (array.value as Proponent[]).map((p) => p.sharePct).filter((s) => s != null);
  if (!shares.length) return null;
  return Math.abs(shares.reduce((sum, s) => sum + s, 0) - 100) < 0.01 ? null : { shares: true };
};

const threadKey = (anchor: MessageAnchor) => `${anchor.kind}:${anchor.key}`;

/**
 * Project submission, generated from the schema in `core/project-schema.ts`.
 * The draft is saved as the user types. The same screen handles corrections:
 * a project sent back by APIEX opens with the reviewer's comments next to the
 * fields and documents they refer to.
 */
@Component({
  selector: 'app-submit-wizard',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CommentThread,
    Field,
    FileInput,
    Icon,
    Loading,
    MzMap,
    PageHeader,
    ...I18N_PIPES,
  ],
  templateUrl: './submit-wizard.html',
  styleUrl: './submit-wizard.scss',
})
export class SubmitWizard {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly projects = inject(ProjectRepository);
  private readonly messageRepo = inject(MessageRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);
  private readonly overlay = inject(Overlay);
  protected readonly session = inject(Session);

  protected readonly steps = STEPS;
  protected readonly sections = PROJECT_SECTIONS;
  protected readonly documentsStep = DOCUMENTS_STEP;
  protected readonly reviewStep = REVIEW_STEP;
  protected readonly proponentsKey = PROPONENTS_KEY;
  protected readonly countries = COUNTRY_CODES;
  protected readonly provinces = PROVINCES;
  protected readonly projectTypes = PROJECT_TYPES;

  protected readonly step = signal(0);
  /** Furthest step opened so far; the stepper lets the user jump back and forth up to it. */
  protected readonly reached = signal(0);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly savedAt = signal<string | null>(null);
  protected readonly documents = signal<ProjectDocument[]>([]);
  /** Set when correcting a project APIEX sent back, rather than writing a draft. */
  protected readonly correcting = signal<Project | null>(null);
  private readonly comments = signal<Message[]>([]);
  private draftId: string | undefined;
  /** Saves run one after the other, so autosave and the buttons never overlap. */
  private pending: Promise<unknown> = Promise.resolve();

  protected readonly proponents = this.fb.array([this.proponentGroup()], sharesAddUp);

  protected readonly form = new FormGroup({
    representative: this.sectionGroup(PROJECT_SECTIONS[0]),
    company: this.sectionGroup(PROJECT_SECTIONS[1]),
    details: this.sectionGroup(PROJECT_SECTIONS[2]),
  });

  /** Form state is not a signal; this makes templates follow it. */
  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: null });

  protected readonly projectType = computed<ProjectType>(() => {
    this.formValue();
    return this.form.controls.details.getRawValue()['type'] as ProjectType;
  });

  protected readonly requiredDocuments = computed(() => requiredDocuments(this.projectType()));

  protected readonly missingDocuments = computed(() => {
    const sent = new Set(this.documents().map((d) => d.category));
    return this.requiredDocuments().filter((category) => !sent.has(category));
  });

  protected readonly marker = computed<GeoPoint | null>(() => {
    this.formValue();
    const { latitude, longitude } = this.form.controls.details.getRawValue();
    return typeof latitude === 'number' && typeof longitude === 'number' ? { latitude, longitude } : null;
  });

  private readonly threads = computed(() => {
    const threads = new Map<string, Message[]>();
    for (const message of this.comments()) {
      if (!message.anchor) continue;
      const key = threadKey(message.anchor);
      threads.set(key, [...(threads.get(key) ?? []), message]);
    }
    return threads;
  });

  /** Open comment threads per step, for the stepper badges. */
  protected readonly openByStep = computed(() => {
    const counts = STEPS.map(() => 0);
    for (const thread of this.threads().values()) {
      if (thread.some((m) => !m.resolved)) counts[anchorStep(thread[0].anchor!)]++;
    }
    return counts;
  });

  protected readonly openComments = computed(() => this.openByStep().reduce((sum, n) => sum + n, 0));

  /** The reviewer's note that came with the request for corrections. */
  protected readonly requestNote = computed(
    () => this.correcting()?.history.filter((e) => e.type === 'changes_requested').at(-1)?.note ?? '',
  );

  protected readonly backLink = computed(() => {
    const project = this.correcting();
    return project ? `/investimentos/${project.id}` : '/investimentos';
  });

  constructor() {
    this.form.controls.details.addControl('proponents', this.proponents);
    this.form.controls.details.controls['type'].valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.applyType());
    this.applyType();
    this.form.valueChanges.pipe(debounceTime(AUTOSAVE_MS), takeUntilDestroyed()).subscribe(() => {
      if (this.form.dirty && !this.loading()) void this.persist().catch(() => undefined);
    });
    void this.init();
  }

  // Template helpers

  protected fieldsOf(section: SectionDef): FieldDef[] {
    const type = this.projectType();
    return section.fields.filter((field) => appliesTo(field, type));
  }

  protected key(section: SectionDef, field: FieldDef): string {
    return fieldKey(section, field);
  }

  protected inMozambique(section: SectionDef, field: FieldDef): boolean {
    this.formValue();
    return this.form.controls[section.id].getRawValue()[field.countryField ?? 'country'] === 'MZ';
  }

  protected thread(kind: MessageAnchor['kind'], key: string): Message[] | undefined {
    return this.threads().get(threadKey({ kind, key }));
  }

  protected isOpen(kind: MessageAnchor['kind'], key: string): boolean {
    return this.thread(kind, key)?.some((m) => !m.resolved) ?? false;
  }

  protected display(section: SectionDef, field: FieldDef): string {
    this.formValue();
    return fieldValue(field, this.form.controls[section.id].getRawValue(), this.i18n);
  }

  protected fileNameFor(category: string): string {
    return this.documents().find((d) => d.category === category)?.file.name ?? '';
  }

  // Actions

  protected addProponent(): void {
    this.proponents.push(this.proponentGroup());
    this.proponents.markAsDirty();
  }

  protected removeProponent(index: number): void {
    this.proponents.removeAt(index);
    this.proponents.markAsDirty();
  }

  protected setCoords(point: GeoPoint | null): void {
    const details = this.form.controls.details;
    details.patchValue({ latitude: point?.latitude ?? null, longitude: point?.longitude ?? null });
    details.markAsDirty();
  }

  protected async addDocument(category: string, file: File): Promise<void> {
    const ref = await this.projects.uploadDocument(file);
    this.documents.update((list) => {
      const old = list.find((d) => d.category === category);
      // During corrections the replaced file is kept, so the reviewer can see what changed.
      const previous = old && this.correcting() ? [...(old.previous ?? []), old.file] : old?.previous;
      return [...list.filter((d) => d.category !== category), { category, file: ref, previous }];
    });
    await this.persist().catch(() => undefined);
  }

  protected async reply(anchor: MessageAnchor, body: string): Promise<void> {
    if (!this.draftId) return;
    await this.messageRepo.send(this.draftId, this.session.user()!, body, anchor);
    this.comments.set(await this.messageRepo.listByProject(this.draftId));
  }

  protected goTo(step: number): void {
    if (step > this.reached() || step === this.step()) return;
    this.error.set('');
    this.step.set(step);
    window.scrollTo({ top: 0 });
  }

  protected back(): void {
    this.goTo(this.step() - 1);
  }

  protected async next(): Promise<void> {
    const group = this.groupAt(this.step());
    if (group) {
      group.markAllAsTouched();
      if (group.invalid) {
        this.error.set('Corrija os campos assinalados antes de continuar.');
        return;
      }
    }
    const target = this.step() + 1;
    if (await this.run(() => this.persist(target))) {
      this.reached.update((r) => Math.max(r, target));
      this.goTo(target);
    }
  }

  protected async saveNow(): Promise<void> {
    await this.run(() => this.persist());
  }

  protected async submit(): Promise<void> {
    const invalid = PROJECT_SECTIONS.findIndex((_, index) => this.groupAt(index)!.invalid);
    if (invalid >= 0) {
      this.groupAt(invalid)!.markAllAsTouched();
      this.step.set(invalid);
      this.error.set('Corrija os campos assinalados antes de continuar.');
      return;
    }
    if (this.missingDocuments().length) {
      this.step.set(DOCUMENTS_STEP);
      this.error.set('Carregue todos os documentos exigidos antes de enviar.');
      return;
    }
    await this.run(async () => {
      await this.persist(REVIEW_STEP);
      const project = await this.projects.submit(this.draftId!, this.session.user()!);
      await this.session.refresh();
      await this.router.navigate(['/investimentos', project.id]);
      this.overlay.toast(this.correcting() ? 'Correcções reenviadas à APIEX.' : 'Projecto enviado à APIEX.');
    });
  }

  // Internals

  private groupAt(step: number): FormGroup | null {
    const section = PROJECT_SECTIONS[step];
    return section ? this.form.controls[section.id] : null;
  }

  /** Queues a save of the whole form. `step` records how far the user got. */
  private persist(step = this.reached()): Promise<void> {
    const job = async () => {
      const value = this.form.getRawValue() as unknown as Pick<
        ProjectDraft,
        'representative' | 'company' | 'details'
      >;
      const project = await this.projects.saveDraft({
        ...value,
        id: this.draftId,
        entityId: this.session.entity()!.id,
        step,
        documents: this.documents(),
      });
      this.form.markAsPristine();
      this.savedAt.set(project.updatedAt);
      if (!this.draftId) {
        this.draftId = project.id;
        // Keep the draft id in the URL so a reload resumes it.
        await this.router.navigate([], { queryParams: { id: project.id }, replaceUrl: true });
      }
    };
    const result = this.pending.then(job, job);
    this.pending = result.catch(() => undefined);
    return result;
  }

  private async run(action: () => Promise<void>): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    this.error.set('');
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
    const project = id ? await this.projects.get(id) : null;
    const mine = project?.entityId === this.session.entity()?.id;
    if (project && mine && project.status === 'draft') {
      this.resume(project);
    } else if (project && mine && project.status === 'changes_requested') {
      this.resume(project);
      this.correcting.set(project);
      this.reached.set(REVIEW_STEP);
      const comments = await this.messageRepo.listByProject(project.id);
      this.comments.set(comments);
      // Open on the first step that has something to correct.
      const first = this.openByStep().findIndex((count) => count > 0);
      this.step.set(first < 0 ? REVIEW_STEP : first);
    } else {
      this.prefill(params.get('tipo'));
    }
    this.loading.set(false);
  }

  private resume(project: Project): void {
    this.draftId = project.id;
    this.proponents.clear();
    for (const _ of project.details.proponents) this.proponents.push(this.proponentGroup());
    this.form.patchValue(project);
    this.form.markAsPristine();
    this.documents.set(project.documents);
    const step = Math.min(project.step, REVIEW_STEP);
    this.step.set(step);
    this.reached.set(step);
  }

  /** A new project starts with what is already known about the user and the entity. */
  private prefill(type: string | null): void {
    const user = this.session.user();
    const entity = this.session.entity();
    if (isProjectType(type)) this.form.controls.details.patchValue({ type });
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
    this.form.markAsPristine();
  }

  /** Fields that do not apply to the chosen project type are switched off, so they are not validated. */
  private applyType(): void {
    const details = this.form.controls.details;
    const type = details.controls['type'].value as ProjectType;
    for (const field of PROJECT_SECTIONS[2].fields) {
      const names = field.kind === 'coords' ? ['latitude', 'longitude'] : [field.name];
      for (const name of names) {
        const control = details.controls[name];
        if (appliesTo(field, type)) control.enable({ emitEvent: false });
        else control.disable({ emitEvent: false });
      }
    }
  }

  private sectionGroup(section: SectionDef): FormGroup<Record<string, AbstractControl>> {
    const controls: Record<string, AbstractControl> = {};
    for (const field of section.fields) {
      if (field.kind === 'coords') {
        controls['latitude'] = new FormControl<number | null>(null, [Validators.min(-90), Validators.max(90)]);
        controls['longitude'] = new FormControl<number | null>(null, [Validators.min(-180), Validators.max(180)]);
        continue;
      }
      const validators: ValidatorFn[] = [];
      if (field.required) validators.push(Validators.required);
      if (field.kind === 'email') validators.push(Validators.email);
      if (field.min !== undefined) validators.push(Validators.min(field.min));
      if (field.max !== undefined) validators.push(Validators.max(field.max));
      controls[field.name] =
        field.kind === 'number'
          ? new FormControl<number | null>(null, validators)
          : this.fb.control(this.initial(field), validators);
    }
    return new FormGroup(controls);
  }

  private initial(field: FieldDef): string {
    switch (field.kind) {
      case 'country':
        return 'MZ';
      case 'projectType':
        return 'investment';
      case 'currency':
        return 'USD';
      default:
        return '';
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
}
