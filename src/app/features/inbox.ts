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
                  <span class="code">{{ conversation.code }}</span>
                  @if (conversation.last; as last) {
                    <small class="muted when">{{ last.createdAt | dateTime }}</small>
                  }
                </span>
                <span class="top">
                  <strong>{{ conversation.title }}</strong>
                  @if (conversation.unread) {
                    <span class="count">{{ conversation.unread }}</span>
                  }
                </span>
                @if (session.isStaff()) {
                  <span class="muted">{{ conversation.entityName }}</span>
                }
                @if (conversation.last; as last) {
                  <span class="preview">{{ last.authorName }}: {{ last.body }}</span>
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
              <a class="btn btn-soft btn-sm" [routerLink]="projectLink(conversation.projectId)">
                <app-icon name="open" [size]="15" />{{ 'Abrir projecto' | t }}
              </a>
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
            <div class="pick">
              <span class="icon-tile grey"><app-icon name="mail" /></span>
              <p>{{ 'Escolha uma conversa.' | t }}</p>
            </div>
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
      background: var(--white);
      box-shadow: var(--shadow-sm);
      overflow: hidden;
    }
    .list {
      max-height: 72vh;
      margin: 0;
      padding: 8px;
      overflow-y: auto;
      border-right: 1px solid var(--line);
      background: #fafbfc;
      list-style: none;
    }
    .list a {
      display: grid;
      gap: 3px;
      margin-bottom: 4px;
      padding: 12px;
      border: 1px solid transparent;
      border-radius: 12px;
      color: var(--ink);
      font-size: 13px;
      text-decoration: none;
      transition: background-color 0.15s;
    }
    .list a:hover {
      background: var(--surface);
    }
    .list a.unread strong {
      font-weight: 700;
    }
    .list a.active {
      border-color: var(--line);
      background: var(--white);
      box-shadow: var(--shadow-sm);
    }
    .top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .top strong {
      font-weight: 600;
    }
    .when {
      font-size: 11.5px;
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
      color: var(--muted);
    }
    .thread {
      display: flex;
      flex-direction: column;
      min-height: 460px;
      max-height: 72vh;
    }
    .pick {
      display: flex;
      flex: 1;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      color: var(--muted);
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
      padding: 14px 18px;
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
      text-decoration: none;
    }
    .messages {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 12px;
      margin: 0;
      padding: 20px 18px;
      overflow-y: auto;
      list-style: none;
    }
    .messages li:not(.empty) {
      align-self: flex-start;
      max-width: min(560px, 88%);
      padding: 10px 14px;
      border-radius: 16px 16px 16px 4px;
      background: var(--surface);
      animation: rise 0.2s ease-out;
    }
    .messages li.mine {
      align-self: flex-end;
      border-radius: 16px 16px 4px 16px;
      background: var(--ink);
      color: var(--white);
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      font-size: 12px;
    }
    .meta small {
      opacity: 0.65;
    }
    .tag {
      padding: 1px 7px;
      border-radius: 999px;
      background: var(--red);
      color: var(--white);
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    .about {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      margin-top: 6px;
      padding: 2px 9px;
      border-radius: 999px;
      background: var(--note-soft);
      font-size: 11.5px;
      font-weight: 600;
      color: var(--note);
    }
    .body {
      margin-top: 4px;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .composer {
      display: flex;
      align-items: end;
      gap: 10px;
      padding: 14px 18px;
      border-top: 1px solid var(--line);
      background: #fafbfc;
    }
    .composer textarea.input {
      min-height: 46px;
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
