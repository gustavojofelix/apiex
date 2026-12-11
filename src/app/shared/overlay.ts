import { Component, ElementRef, Injectable, computed, effect, inject, signal, viewChild } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { DateTimePipe, NumberPipe, TranslatePipe } from '../core/i18n/i18n';
import { FileRef } from '../core/models';
import { Icon } from './icon';

interface Ask {
  title: string;
  message?: string;
  /** Present for a question that needs a written answer. */
  inputLabel?: string;
  confirmLabel?: string;
  danger?: boolean;
  done: (answer: string | null) => void;
}

interface Toast {
  id: number;
  message: string;
  kind: 'ok' | 'error';
}

const TOAST_MS = 3800;
/** Shown when the content of a file is not available (the demo keeps only its name and size). */
const SAMPLE_DOCUMENT = 'mock/documento-exemplo.pdf';

/**
 * Confirmations, short questions, toasts and the document preview.
 * Texts are Portuguese i18n keys; text that carries a name is translated by the caller.
 */
@Injectable({ providedIn: 'root' })
export class Overlay {
  readonly ask = signal<Ask | null>(null);
  readonly toasts = signal<Toast[]>([]);
  readonly file = signal<FileRef | null>(null);

  /** Files picked in this browser session, so their preview can show the real content. */
  private readonly picked = new Map<string, string>();
  private nextToast = 0;

  confirm(options: Omit<Ask, 'done' | 'inputLabel'>): Promise<boolean> {
    return new Promise((resolve) => this.ask.set({ ...options, done: (answer) => resolve(answer !== null) }));
  }

  /** Resolves with the trimmed answer, or null if the user gave up. */
  prompt(options: Omit<Ask, 'done'> & { inputLabel: string }): Promise<string | null> {
    return new Promise((resolve) => this.ask.set({ ...options, done: resolve }));
  }

  toast(message: string, kind: Toast['kind'] = 'ok'): void {
    const id = ++this.nextToast;
    this.toasts.update((list) => [...list, { id, message, kind }]);
    setTimeout(() => this.dismiss(id), TOAST_MS);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((toast) => toast.id !== id));
  }

  preview(file: FileRef): void {
    this.file.set(file);
  }

  remember(file: File): void {
    if (file.type === 'application/pdf') this.picked.set(keyOf(file), URL.createObjectURL(file));
  }

  /** The file's own content if it was picked in this session; otherwise null. */
  contentOf(file: FileRef): string | null {
    return this.picked.get(keyOf(file)) ?? null;
  }
}

function keyOf(file: { name: string; size: number }): string {
  return `${file.name}|${file.size}`;
}

/** Renders what `Overlay` asks for. Lives once, at the root of the app. */
@Component({
  selector: 'app-overlay-host',
  imports: [Icon, TranslatePipe, DateTimePipe, NumberPipe],
  template: `
    <dialog #askBox class="ask" (close)="answer(null)">
      @if (overlay.ask(); as ask) {
        <form (submit)="submit($event)">
          <span class="icon-tile" [class.amber]="!ask.danger">
            <app-icon [name]="ask.danger ? 'warning' : 'help'" />
          </span>
          <h2>{{ ask.title | t }}</h2>
          @if (ask.message) {
            <p class="muted">{{ ask.message | t }}</p>
          }
          @if (ask.inputLabel) {
            <label class="field">
              <span class="field-label">{{ ask.inputLabel | t }}</span>
              <textarea #answerBox class="input" rows="3" required></textarea>
            </label>
          }
          <div class="buttons">
            <button type="button" class="btn btn-outline" (click)="answer(null)">{{ 'Cancelar' | t }}</button>
            <button type="submit" class="btn" [class]="ask.danger ? 'btn-primary' : 'btn-dark'">
              {{ ask.confirmLabel ?? 'Confirmar' | t }}
            </button>
          </div>
        </form>
      }
    </dialog>

    <dialog #viewer class="viewer" (close)="overlay.file.set(null)">
      @if (overlay.file(); as file) {
        <header>
          <span class="icon-tile"><app-icon name="file" /></span>
          <div>
            <h2>{{ file.name }}</h2>
            <small class="muted">
              {{ file.size / 1024 | num }} KB · {{ 'Enviado em' | t }} {{ file.uploadedAt | dateTime }}
            </small>
          </div>
          <button type="button" class="btn btn-ghost btn-icon" [attr.aria-label]="'Fechar' | t" (click)="viewer.close()">
            <app-icon name="close" [size]="20" />
          </button>
        </header>
        @if (!real()) {
          <p class="notice">
            {{
              'Demonstração: o conteúdo dos ficheiros não fica guardado neste navegador, por isso mostra-se um documento de exemplo.'
                | t
            }}
          </p>
        }
        <iframe [src]="source()" [title]="file.name"></iframe>
      }
    </dialog>

    <div class="toasts" role="status" aria-live="polite">
      @for (toast of overlay.toasts(); track toast.id) {
        <button type="button" class="toast" [class.error]="toast.kind === 'error'" (click)="overlay.dismiss(toast.id)">
          <app-icon [name]="toast.kind === 'error' ? 'warning' : 'check-circle'" [size]="20" />
          {{ toast.message | t }}
        </button>
      }
    </div>
  `,
  styles: `
    dialog {
      padding: 0;
      border: 0;
      border-radius: 20px;
      background: var(--white);
      color: var(--ink);
      box-shadow: var(--shadow-lg);
    }
    dialog[open] {
      animation: pop 0.2s ease-out;
    }
    dialog::backdrop {
      background: rgb(10 12 18 / 55%);
      backdrop-filter: blur(3px);
    }
    @keyframes pop {
      from {
        opacity: 0;
        transform: translateY(12px) scale(0.97);
      }
    }
    .ask {
      width: min(440px, calc(100vw - 32px));
    }
    .ask form {
      display: grid;
      gap: 10px;
      padding: 26px;
    }
    h2 {
      font-size: 18px;
      line-height: 1.3;
    }
    .ask h2 {
      margin-top: 6px;
    }
    .field {
      margin-top: 6px;
    }
    .buttons {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      margin-top: 14px;
    }
    .viewer {
      width: min(960px, calc(100vw - 32px));
      height: min(88vh, 900px);
      max-height: none;
      overflow: hidden;
    }
    .viewer[open] {
      display: flex;
      flex-direction: column;
    }
    header {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 16px 14px 20px;
      border-bottom: 1px solid var(--line);
    }
    header div {
      flex: 1;
      min-width: 0;
    }
    header h2 {
      overflow: hidden;
      font-size: 16px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .notice {
      margin: 12px 16px 0;
      font-size: 13px;
    }
    iframe {
      flex: 1;
      width: 100%;
      margin-top: 12px;
      border: 0;
      background: var(--surface);
    }
    .toasts {
      position: fixed;
      left: 50%;
      bottom: 24px;
      z-index: 60;
      display: grid;
      justify-items: center;
      gap: 8px;
      transform: translateX(-50%);
      pointer-events: none;
    }
    .toast {
      display: flex;
      align-items: center;
      gap: 10px;
      max-width: min(520px, calc(100vw - 32px));
      padding: 12px 18px 12px 14px;
      border: 0;
      border-radius: 14px;
      background: var(--ink);
      color: var(--white);
      font-size: 14px;
      font-weight: 600;
      text-align: left;
      box-shadow: var(--shadow-lg);
      cursor: pointer;
      pointer-events: auto;
      animation: rise 0.25s ease-out;
    }
    .toast app-icon {
      color: #5fd98a;
    }
    .toast.error app-icon {
      color: #ff8fa3;
    }
  `,
})
export class OverlayHost {
  protected readonly overlay = inject(Overlay);
  private readonly sanitizer = inject(DomSanitizer);

  private readonly askBox = viewChild.required<ElementRef<HTMLDialogElement>>('askBox');
  private readonly viewer = viewChild.required<ElementRef<HTMLDialogElement>>('viewer');
  private readonly answerBox = viewChild<ElementRef<HTMLTextAreaElement>>('answerBox');

  protected readonly real = computed(() => {
    const file = this.overlay.file();
    return file ? this.overlay.contentOf(file) : null;
  });
  // Both sources are ours: a blob made from a file the user picked, or the bundled sample.
  protected readonly source = computed(() =>
    this.sanitizer.bypassSecurityTrustResourceUrl(this.real() ?? SAMPLE_DOCUMENT),
  );

  constructor() {
    effect(() => toggle(this.askBox().nativeElement, !!this.overlay.ask()));
    effect(() => toggle(this.viewer().nativeElement, !!this.overlay.file()));
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const box = this.answerBox()?.nativeElement;
    if (box && !box.value.trim()) return;
    this.answer(box ? box.value.trim() : '');
  }

  /** Null means the user cancelled (button, Escape or backdrop). */
  protected answer(value: string | null): void {
    const ask = this.overlay.ask();
    if (!ask) return;
    this.overlay.ask.set(null);
    ask.done(value);
  }
}

function toggle(dialog: HTMLDialogElement, open: boolean): void {
  if (open && !dialog.open) dialog.showModal();
  if (!open && dialog.open) dialog.close();
}
