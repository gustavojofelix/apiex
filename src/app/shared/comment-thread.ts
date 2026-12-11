import { Component, computed, input, output } from '@angular/core';
import { DateTimePipe, TranslatePipe } from '../core/i18n/i18n';
import { Message } from '../core/models';

/**
 * The comments on one field or document: APIEX asks, the investor answers,
 * APIEX marks it resolved. The parent owns the data and does the sending.
 */
@Component({
  selector: 'app-comment-thread',
  imports: [TranslatePipe, DateTimePipe],
  template: `
    <div class="thread" [class.resolved]="resolved()">
      @if (resolved()) {
        <p class="state">{{ 'Resolvido' | t }}</p>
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
              <button type="button" class="link-btn" [disabled]="busy()" (click)="resolve.emit(!resolved())">
                {{ (resolved() ? 'Reabrir' : 'Marcar como resolvido') | t }}
              </button>
            }
            <button type="submit" class="btn btn-outline btn-sm" [disabled]="busy()">
              {{ (messages().length ? 'Responder' : 'Comentar') | t }}
            </button>
          </div>
        </form>
      }
    </div>
  `,
  styles: `
    .thread {
      display: grid;
      gap: 10px;
      padding: 12px 14px;
      border-left: 4px solid #8e24aa;
      border-radius: 8px;
      background: #faf3fc;
    }
    .resolved {
      border-left-color: var(--ok);
      background: #f1f8f1;
    }
    .state {
      font-size: 12px;
      font-weight: 700;
      color: var(--ok);
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 8px;
      font-size: 13px;
    }
    .meta small {
      color: var(--muted);
    }
    .tag {
      padding: 0 6px;
      border-radius: 4px;
      background: var(--ink);
      color: var(--white);
      font-size: 10px;
      font-weight: 700;
    }
    .body {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    textarea.input {
      min-height: 60px;
      background: var(--white);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: 14px;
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
