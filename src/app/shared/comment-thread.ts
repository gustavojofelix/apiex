import { Component, computed, input, output } from '@angular/core';
import { DateTimePipe, TranslatePipe } from '../core/i18n/i18n';
import { Message } from '../core/models';
import { Icon } from './icon';

/**
 * The comments on one field or document: APIEX asks, the investor answers,
 * APIEX marks it resolved. The parent owns the data and does the sending.
 */
@Component({
  selector: 'app-comment-thread',
  imports: [Icon, TranslatePipe, DateTimePipe],
  template: `
    <div class="thread" [class.resolved]="resolved()">
      @if (resolved()) {
        <p class="state"><app-icon name="check-circle" [size]="16" />{{ 'Resolvido' | t }}</p>
      }
      @for (message of messages(); track message.id) {
        <div class="message" [class.staff]="message.authorRole === 'staff'">
          <p class="meta">
            <strong>{{ message.authorName }}</strong>
            @if (message.authorRole === 'staff') {
              <span class="tag">APIEX</span>
            }
            <small>{{ message.createdAt | dateTime }}</small>
          </p>
          <p class="body">{{ message.body }}</p>
        </div>
      }
      @if (canReply()) {
        <form (submit)="submit($event, box)">
          <textarea
            #box
            class="input"
            rows="2"
            [placeholder]="(messages().length ? 'Responder…' : 'Escreva o comentário…') | t"
            [attr.aria-label]="'Comentário' | t"
          ></textarea>
          <div class="actions">
            @if (canResolve() && messages().length) {
              <button
                type="button"
                class="btn btn-sm"
                [class]="resolved() ? 'btn-ghost' : 'btn-soft ok'"
                [disabled]="busy()"
                (click)="resolve.emit(!resolved())"
              >
                <app-icon [name]="resolved() ? 'undo' : 'check'" [size]="16" />
                {{ (resolved() ? 'Reabrir' : 'Marcar como resolvido') | t }}
              </button>
            }
            <button type="submit" class="btn btn-dark btn-sm" [disabled]="busy()">
              <app-icon name="send" [size]="15" />{{ (messages().length ? 'Responder' : 'Comentar') | t }}
            </button>
          </div>
        </form>
      }
    </div>
  `,
  styles: `
    .thread {
      display: grid;
      gap: 12px;
      padding: 14px 16px;
      border: 1px solid #e6cdf1;
      border-radius: 14px;
      background: var(--note-soft);
    }
    .resolved {
      border-color: #bfe5ca;
      background: var(--ok-soft);
    }
    .state {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      font-weight: 700;
      color: var(--ok);
    }
    .message {
      padding: 10px 12px;
      border-radius: 12px;
      background: var(--white);
      box-shadow: var(--shadow-sm);
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      font-size: 13px;
    }
    .meta small {
      color: var(--muted);
    }
    .tag {
      padding: 1px 7px;
      border-radius: 999px;
      background: var(--ink);
      color: var(--white);
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    .body {
      margin-top: 2px;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    textarea.input {
      min-height: 60px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 8px;
    }
  `,
})
export class CommentThread {
  readonly messages = input.required<Message[]>();
  readonly canReply = input(false);
  /** Staff only. */
  readonly canResolve = input(false);
  readonly busy = input(false);
  readonly send = output<string>();
  readonly resolve = output<boolean>();

  protected readonly resolved = computed(() => {
    const messages = this.messages();
    return messages.length > 0 && messages.every((m) => m.resolved);
  });

  protected submit(event: Event, box: HTMLTextAreaElement): void {
    event.preventDefault();
    const body = box.value.trim();
    if (!body) return;
    this.send.emit(body);
    box.value = '';
  }
}
