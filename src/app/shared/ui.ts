import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { AbstractControl, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ACCEPTED_FILE_TYPES, ENTITY_STATUS_LABEL, MAX_FILE_BYTES, PROJECT_STATUS_LABEL } from '../core/catalog';
import { TranslatePipe } from '../core/i18n/i18n';
import { Icon, IconName } from './icon';
import { Overlay } from './overlay';

/**
 * Placeholder wordmark. Replace with the official APIEX logo file when the
 * agency supplies it.
 */
@Component({
  selector: 'app-logo',
  imports: [TranslatePipe],
  template: `
    <span class="mark" aria-hidden="true">API<span class="ex">EX</span></span>
    <span class="country" aria-hidden="true">MOÇAMBIQUE</span>
    @if (!compact()) {
      <span class="tagline">{{ 'Agência para a Promoção de Investimento e Exportações' | t }}</span>
    }
    <span class="sr-only">APIEX Moçambique</span>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      color: var(--white);
      line-height: 1;
      text-align: center;
    }
    .mark {
      font-size: 30px;
      font-weight: 800;
      letter-spacing: -0.04em;
    }
    .ex {
      color: var(--red);
    }
    .country {
      margin-top: 2px;
      padding-bottom: 3px;
      border-bottom: 1px solid var(--red);
      font-size: 8px;
      letter-spacing: 0.42em;
      color: #ff8a9d;
    }
    .tagline {
      max-width: 110px;
      margin-top: 4px;
      font-size: 7px;
      font-weight: 600;
      line-height: 1.2;
    }
  `,
})
export class Logo {
  readonly compact = input(false);
}

/** Page title with its icon, an optional way back and room for the page's main actions. */
@Component({
  selector: 'app-page-header',
  imports: [Icon, RouterLink, TranslatePipe],
  template: `
    @if (back(); as link) {
      <a class="back" [routerLink]="link"><app-icon name="back" [size]="16" />{{ 'Voltar' | t }}</a>
    }
    <header>
      <span class="icon-tile"><app-icon [name]="icon()" /></span>
      <h1>{{ title() }}</h1>
      <div class="actions"><ng-content /></div>
    </header>
  `,
  styles: `
    :host {
      display: block;
      margin-bottom: 24px;
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px 14px;
    }
    h1 {
      flex: 1 1 240px;
      min-width: 0;
      font-size: clamp(21px, 2.4vw, 26px);
      font-weight: 700;
      line-height: 1.2;
      letter-spacing: -0.02em;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    .actions:empty {
      display: none;
    }
    .back {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 14px;
      padding: 5px 12px 5px 8px;
      border: 1px solid var(--line);
      border-radius: 999px;
      background: var(--white);
      font-size: 13px;
      font-weight: 600;
      color: var(--ink-2);
      text-decoration: none;
      transition:
        border-color 0.15s,
        color 0.15s;
    }
    .back:hover {
      border-color: var(--line-strong);
      color: var(--red);
    }
  `,
})
export class PageHeader {
  readonly icon = input.required<IconName>();
  readonly title = input.required<string>();
  /** Route to go back to; omit on top-level pages. */
  readonly back = input<string | null>(null);
}

const ERROR_TEXT: Record<string, string> = {
  required: 'Campo obrigatório.',
  email: 'E-mail inválido.',
  minlength: 'Demasiado curto.',
  pattern: 'Formato inválido.',
  min: 'Valor inválido.',
  max: 'Valor inválido.',
};

/** Label + projected control + validation message. */
@Component({
  selector: 'app-field',
  imports: [TranslatePipe],
  template: `
    <label class="field">
      <span class="field-label">
        {{ label() }}
        @if (required()) {
          <span class="req" aria-hidden="true">*</span>
        }
      </span>
      <ng-content />
    </label>
    @if (error(); as message) {
      <span class="field-error" role="alert">{{ message | t }}</span>
    }
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
  `,
})
export class Field {
  readonly label = input.required<string>();
  readonly control = input<AbstractControl | null>(null);

  /** Bumped on every control event: form state is not a signal, so this bridges it. */
  private readonly changes = signal(0);

  protected readonly required = computed(() => {
    this.changes();
    return this.control()?.hasValidator(Validators.required) ?? false;
  });

  protected readonly error = computed(() => {
    this.changes();
    const control = this.control();
    if (!control?.touched || !control.errors) return '';
    const key = Object.keys(control.errors)[0];
    return ERROR_TEXT[key] ?? 'Valor inválido.';
  });

  constructor() {
    effect((onCleanup) => {
      const subscription = this.control()?.events.subscribe(() => this.changes.update((n) => n + 1));
      onCleanup(() => subscription?.unsubscribe());
    });
  }
}

/** File picker that checks type and size before handing the file over. */
@Component({
  selector: 'app-file-input',
  imports: [TranslatePipe, Icon],
  template: `
    <div
      class="box"
      [class.over]="over()"
      [class.filled]="!!fileName()"
      (dragover)="$event.preventDefault(); over.set(true)"
      (dragleave)="over.set(false)"
      (drop)="onDrop($event)"
    >
      <app-icon class="doc" [name]="fileName() ? 'check-circle' : 'file'" [size]="20" />
      <span class="name" [class.muted]="!fileName()">
        {{ fileName() || ('Arraste o ficheiro ou carregue: PDF ou Word, até 30 MB' | t) }}
      </span>
      <label class="btn btn-sm" [class]="fileName() ? 'btn-outline' : 'btn-dark'">
        <app-icon name="upload" [size]="16" />
        {{ (fileName() ? 'Substituir' : 'Carregar') | t }}
        <input
          class="sr-only"
          type="file"
          [accept]="accept"
          [attr.aria-label]="label()"
          (change)="onChange($event)"
        />
      </label>
    </div>
    @if (error()) {
      <span class="field-error" role="alert">{{ error() | t }}</span>
    }
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .box {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 52px;
      padding: 8px 8px 8px 14px;
      border: 1.5px dashed var(--line-strong);
      border-radius: 12px;
      background: var(--white);
      transition:
        border-color 0.15s,
        background-color 0.15s;
    }
    .box:hover {
      border-color: #b9bfcc;
    }
    .box.over {
      border-color: var(--blue);
      background: var(--info-soft);
    }
    .box.filled {
      border-style: solid;
      border-color: #bfe5ca;
      background: #f6fcf8;
    }
    .doc {
      color: var(--muted);
    }
    .filled .doc {
      color: var(--ok);
    }
    .name {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 14px;
    }
    label:focus-within {
      outline: 3px solid var(--blue);
      outline-offset: 2px;
    }
  `,
})
export class FileInput {
  /** Accessible name: what this file is. */
  readonly label = input.required<string>();
  readonly fileName = input('');
  readonly picked = output<File>();
  private readonly overlay = inject(Overlay);

  protected readonly accept = ACCEPTED_FILE_TYPES;
  protected readonly error = signal('');

  protected readonly over = signal(false);

  protected onChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    this.check(file);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.over.set(false);
    this.check(event.dataTransfer?.files[0]);
  }

  private check(file: File | undefined): void {
    if (!file) return;
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!ACCEPTED_FILE_TYPES.split(',').includes(extension)) {
      this.error.set('Só são aceites ficheiros PDF ou Word.');
    } else if (file.size > MAX_FILE_BYTES) {
      this.error.set('O ficheiro excede o limite de 30 MB.');
    } else {
      this.error.set('');
      this.overlay.remember(file);
      this.picked.emit(file);
    }
  }
}

const STATUS_LABEL: Record<string, string> = { ...ENTITY_STATUS_LABEL, ...PROJECT_STATUS_LABEL };

@Component({
  selector: 'app-status',
  imports: [TranslatePipe],
  template: `<span class="badge" [class]="status()">{{ label() | t }}</span>`,
  styles: `
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 10px 3px 8px;
      border-radius: 999px;
      background: var(--surface);
      font-size: 12px;
      font-weight: 600;
      line-height: 1.5;
      white-space: nowrap;
      color: #4d5464;
    }
    .badge::before {
      content: '';
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: currentColor;
    }
    .approved {
      background: var(--ok-soft);
      color: var(--ok);
    }
    .pending {
      background: var(--warn-soft);
      color: var(--warn);
    }
    .in_review {
      background: var(--info-soft);
      color: var(--info);
    }
    .rejected {
      background: var(--red-soft);
      color: var(--red-dark);
    }
    .changes_requested {
      background: var(--note-soft);
      color: var(--note);
    }
  `,
})
export class StatusBadge {
  readonly status = input.required<string>();
  protected readonly label = computed(() => STATUS_LABEL[this.status()] ?? this.status());
}

@Component({
  selector: 'app-loading',
  imports: [TranslatePipe],
  template: `<p class="empty" role="status"><span class="spinner" aria-hidden="true"></span>{{ 'A carregar…' | t }}</p>`,
  styles: `
    p {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
    }
    .spinner {
      width: 18px;
      height: 18px;
      border: 2.5px solid var(--line-strong);
      border-top-color: var(--red);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
  `,
})
export class Loading {}
