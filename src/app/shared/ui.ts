import { Component, computed, effect, input, output, signal } from '@angular/core';
import { AbstractControl, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ACCEPTED_FILE_TYPES, ENTITY_STATUS_LABEL, MAX_FILE_BYTES, PROJECT_STATUS_LABEL } from '../core/catalog';
import { TranslatePipe } from '../core/i18n/i18n';
import { Icon, IconName } from './icon';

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

/** Grey title bar at the top of every page, as in the original design. */
@Component({
  selector: 'app-page-header',
  imports: [Icon, RouterLink, TranslatePipe],
  template: `
    @if (back(); as link) {
      <a class="back" [routerLink]="link"><app-icon name="back" [size]="18" />{{ 'Voltar' | t }}</a>
    }
    <header>
      <app-icon [name]="icon()" />
      <h1>{{ title() }}</h1>
    </header>
  `,
  styles: `
    :host {
      display: block;
      margin-bottom: 24px;
    }
    header {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 18px;
      border-radius: 8px;
      background: var(--surface);
    }
    h1 {
      font-size: 20px;
      font-weight: 500;
    }
    .back {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 10px;
      font-size: 13px;
      font-weight: 600;
      color: var(--ink);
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
      (dragover)="$event.preventDefault(); over.set(true)"
      (dragleave)="over.set(false)"
      (drop)="onDrop($event)"
    >
      <span class="name" [class.muted]="!fileName()">
        {{ fileName() || ('Arraste o ficheiro ou carregue: PDF ou Word, até 30 MB' | t) }}
      </span>
      <label class="btn btn-blue btn-sm">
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
      min-height: 44px;
      padding: 4px 5px 4px 14px;
      border: 2px dashed transparent;
      border-radius: 12px;
      background: var(--field);
    }
    .box.over {
      border-color: var(--blue);
      background: var(--white);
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
      outline: 3px solid var(--ink);
      outline-offset: 2px;
    }
  `,
})
export class FileInput {
  /** Accessible name: what this file is. */
  readonly label = input.required<string>();
  readonly fileName = input('');
  readonly picked = output<File>();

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
      display: inline-block;
      padding: 2px 12px;
      border: 1.5px solid currentColor;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      color: var(--muted);
    }
    .approved {
      color: var(--ok);
    }
    .pending {
      color: var(--warn);
    }
    .in_review {
      color: #1565c0;
    }
    .rejected {
      color: var(--red);
    }
    .changes_requested {
      color: #8e24aa;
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
  template: `<p class="empty" role="status">{{ 'A carregar…' | t }}</p>`,
})
export class Loading {}
