import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { Session } from '../core/auth/session';
import { DEMO_MODE } from '../core/data/provide-data';
import { DataError, MessageRepository } from '../core/data/repositories';
import { I18N_PIPES } from '../core/i18n/i18n';
import { Message } from '../core/models';
import { anchorLabel } from '../core/project-schema';
import { Icon } from '../shared/icon';
import { load } from '../shared/load';
import { Loading, PageHeader, StatusBadge } from '../shared/ui';

/**
 * Inbox: one conversation per project between the investor and APIEX.
 * Review comments made on a field or document appear here too, labelled with
 * what they refer to.
 */
@Component({
  selector: 'app-inbox',
  imports: [RouterLink, PageHeader, Loading, StatusBadge, Icon, ...I18N_PIPES],
  template: `
    <app-page-header icon="mail" [title]="'Mensagens' | t" />
    @if (demo) {
      <p class="notice">
        {{
          'Demonstração: as mensagens ficam guardadas neste navegador. Para ver a resposta do outro lado, saia e entre com a outra conta.'
            | t
        }}
      </p>
    }

    @if (conversations.value(); as list) {
      <div class="inbox" [class.reading]="current()">
        <ul class="list" [attr.aria-label]="'Conversas' | t">
          @for (conversation of list; track conversation.projectId) {
            <li>
              <a
                routerLink="/mensagens"
                [queryParams]="{ p: conversation.projectId }"
                [class.active]="conversation.projectId === current()?.projectId"
                [class.unread]="conversation.unread > 0"
              >
                <span class="top">
                  <strong>{{ conversation.code }} · {{ conversation.title }}</strong>
                  @if (conversation.unread) {
                    <span class="count">{{ conversation.unread }}</span>
                  }
                </span>
                @if (session.isStaff()) {
                  <span class="muted">{{ conversation.entityName }}</span>
                }
                @if (conversation.last; as last) {
                  <span class="preview">{{ last.authorName }}: {{ last.body }}</span>
                  <small class="muted">{{ last.createdAt | dateTime }}</small>
                } @else {
                  <span class="preview muted">{{ 'Sem mensagens.' | t }}</span>
                }
              </a>
            </li>
          } @empty {
            <li class="empty">{{ 'Ainda não há conversas. Cada projecto submetido tem a sua.' | t }}</li>
          }
        </ul>

        <section class="thread">
          @if (current(); as conversation) {
            <header>
              <a class="back" routerLink="/mensagens"><app-icon name="back" [size]="18" />{{ 'Conversas' | t }}</a>
              <h2>{{ conversation.code }} · {{ conversation.title }}</h2>
              <app-status [status]="conversation.status" />
              <a [routerLink]="projectLink(conversation.projectId)">{{ 'Abrir projecto' | t }}</a>
            </header>

            @if (messages(); as thread) {
              <ol class="messages">
                @for (message of thread; track message.id) {
                  <li [class.mine]="message.authorId === session.user()?.id">
                    <p class="meta">
                      <strong>{{ message.authorName }}</strong>
                      @if (message.authorRole === 'staff') {
                        <span class="tag">APIEX</span>
                      }
                      <small>{{ message.createdAt | dateTime }}</small>
                    </p>
                    @if (message.anchor; as anchor) {
                      <p class="about">
                        <app-icon name="comment" [size]="14" />
                        {{ (anchor.kind === 'document' ? 'Sobre o documento' : 'Sobre o campo') | t }}:
                        {{ label(message) | t }}
                        @if (message.resolved) {
                          · {{ 'Resolvido' | t }}
                        }
                      </p>
                    }
                    <p class="body">{{ message.body }}</p>
                  </li>
                } @empty {
                  <li class="empty">{{ 'Sem mensagens. Escreva a primeira.' | t }}</li>
                }
              </ol>
            } @else {
              <app-loading />
            }

            @if (error()) {
              <p class="notice error" role="alert">{{ error() | t }}</p>
            }
            <form class="composer" (submit)="send($event, box)">
              <textarea
                #box
                class="input"
                rows="2"
                [placeholder]="'Escreva a mensagem…' | t"
                [attr.aria-label]="'Mensagem' | t"
                (keydown.control.enter)="send($event, box)"
              ></textarea>
              <button type="submit" class="btn btn-primary" [disabled]="busy()">
                <app-icon name="send" [size]="18" />{{ 'Enviar' | t }}
              </button>
            </form>
          } @else {
            <p class="empty">{{ 'Escolha uma conversa.' | t }}</p>
          }
        </section>
      </div>
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .notice {
      max-width: 860px;
      margin-bottom: 16px;
    }
    .inbox {
      display: grid;
      grid-template-columns: minmax(240px, 340px) minmax(0, 1fr);
      border: 1px solid var(--line);
      border-radius: var(--radius);
      overflow: hidden;
    }
    .list {
      max-height: 70vh;
      margin: 0;
      padding: 0;
      overflow-y: auto;
      border-right: 1px solid var(--line);
      list-style: none;
    }
    .list a {
      display: grid;
      gap: 2px;
      padding: 12px 14px;
      border-left: 4px solid transparent;
      border-bottom: 1px solid var(--line);
      color: var(--ink);
      font-size: 13px;
      text-decoration: none;
    }
    .list a:hover {
      background: var(--surface);
    }
    .list a.unread {
      border-left-color: var(--red);
      background: #fdf3f5;
    }
    .list a.active {
      border-left-color: var(--ink);
      background: var(--surface);
    }
    .top {
      display: flex;
      align-items: start;
      justify-content: space-between;
      gap: 8px;
    }
    .count {
      flex: none;
      min-width: 20px;
      padding: 0 6px;
      border-radius: 10px;
      background: var(--red);
      color: var(--white);
      font-size: 11px;
      font-weight: 700;
      text-align: center;
    }
    .preview {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .thread {
      display: flex;
      flex-direction: column;
      min-height: 420px;
      max-height: 70vh;
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 14px;
      padding: 12px 16px;
      border-bottom: 1px solid var(--line);
      font-size: 13px;
    }
    header h2 {
      flex: 1 1 200px;
      font-size: 16px;
    }
    .back {
      display: none;
      align-items: center;
      gap: 4px;
      color: var(--ink);
      font-weight: 600;
    }
    .messages {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 12px;
      margin: 0;
      padding: 16px;
      overflow-y: auto;
      list-style: none;
    }
    .messages li:not(.empty) {
      align-self: flex-start;
      max-width: min(560px, 88%);
      padding: 10px 14px;
      border-radius: 14px 14px 14px 4px;
      background: var(--surface);
    }
    .messages li.mine {
      align-self: flex-end;
      border-radius: 14px 14px 4px 14px;
      background: #e7f0fb;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 8px;
      font-size: 12px;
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
    .about {
      margin-top: 4px;
      font-size: 12px;
      font-weight: 600;
      color: #8e24aa;
    }
    .about app-icon {
      vertical-align: middle;
    }
    .body {
      margin-top: 4px;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .composer {
      display: flex;
      align-items: end;
      gap: 12px;
      padding: 12px 16px;
      border-top: 1px solid var(--line);
    }
    .composer textarea.input {
      min-height: 48px;
    }
    .thread > .notice {
      margin: 0 16px 8px;
    }
    @media (max-width: 760px) {
      .inbox {
        grid-template-columns: minmax(0, 1fr);
      }
      .inbox.reading .list,
      .inbox:not(.reading) .thread {
        display: none;
      }
      .list {
        border-right: 0;
      }
      .back {
        display: inline-flex;
      }
    }
  `,
})
export class Inbox {
  private readonly repo = inject(MessageRepository);
  protected readonly session = inject(Session);

  protected readonly demo = DEMO_MODE;
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  /** Null while the open conversation loads. */
  protected readonly messages = signal<Message[] | null>(null);

  protected readonly conversations = load(() => this.repo.conversations(this.session.user()!));

  private readonly requested = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((params) => params.get('p'))),
    { initialValue: null },
  );

  /** The conversation in the URL, if the user takes part in it. */
  protected readonly current = computed(
    () => this.conversations.value()?.find((c) => c.projectId === this.requested()) ?? null,
  );
  private readonly currentId = computed(() => this.current()?.projectId ?? null);

  constructor() {
    effect(() => void this.open(this.currentId()));
  }

  protected projectLink(projectId: string): string {
    return this.session.isStaff() ? `/admin/projectos/${projectId}` : `/investimentos/${projectId}`;
  }

  protected label(message: Message): string {
    return anchorLabel(message.anchor!);
  }

  protected async send(event: Event, box: HTMLTextAreaElement): Promise<void> {
    event.preventDefault();
    const projectId = this.currentId();
    if (!projectId || this.busy() || !box.value.trim()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.repo.send(projectId, this.session.user()!, box.value, null);
      box.value = '';
      this.messages.set(await this.repo.listByProject(projectId));
      await this.conversations.reload();
    } catch (error) {
      this.error.set(error instanceof DataError ? error.message : 'Não foi possível guardar. Tente novamente.');
    } finally {
      this.busy.set(false);
    }
  }

  private async open(projectId: string | null): Promise<void> {
    this.messages.set(null);
    if (!projectId) return;
    const messages = await this.repo.listByProject(projectId);
    if (this.currentId() !== projectId) return;
    this.messages.set(messages);
    const me = this.session.user()!.id;
    if (messages.some((m) => !m.readBy.includes(me))) {
      await this.repo.markRead(projectId, me);
      await Promise.all([this.conversations.reload(), this.session.refreshUnreadMessages()]);
    }
  }
}
