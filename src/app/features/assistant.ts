import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../core/auth/session';
import { OPEN_STATUSES, PROJECT_STATUS_LABEL, requiredDocuments } from '../core/catalog';
import { ProjectRepository } from '../core/data/repositories';
import { I18n, TranslatePipe } from '../core/i18n/i18n';
import { Icon } from '../shared/icon';

interface Reply {
  /** Already translated. */
  text: string;
  bullets?: string[];
  link?: { label: string; url: string };
}

interface Turn extends Partial<Reply> {
  from: 'user' | 'assistant';
  text: string;
}

type Topic = 'documents' | 'status' | 'process' | 'queue' | 'totals';

const QUESTIONS: Record<Topic, string> = {
  documents: 'Que documentos preciso para um projecto de investimento?',
  status: 'Em que estado estão os meus projectos?',
  process: 'Como funciona a aprovação de um projecto?',
  queue: 'Que projectos precisam da minha atenção?',
  totals: 'Quanto investimento foi aprovado até agora?',
};

/** Words that send a typed question to a prepared answer. */
const KEYWORDS: [Topic, RegExp][] = [
  ['documents', /document|ficheir|file/i],
  ['queue', /aten[cç][aã]o|fila|atribu|queue|attention/i],
  ['totals', /quanto|total|invest.*aprovad|how much/i],
  ['status', /estado|meus projectos|status|my projects/i],
  ['process', /aprova|processo|passos|approval|process/i],
];

const THINKING_MS = 900;

/**
 * Preview of the assistant. It answers a fixed set of questions with texts
 * prepared here, filled in with the portal's own data; no language model is
 * involved until the server exists (phase 2).
 */
@Component({
  selector: 'app-assistant',
  imports: [Icon, RouterLink, TranslatePipe],
  template: `
    @if (open()) {
      <section class="panel" role="dialog" [attr.aria-label]="'Assistente APIEX' | t">
        <header>
          <span class="spark"><app-icon name="sparkle" [size]="20" /></span>
          <div>
            <strong>{{ 'Assistente APIEX' | t }}</strong>
            <span class="tag">{{ 'Pré-visualização' | t }}</span>
          </div>
          <button type="button" [attr.aria-label]="'Fechar' | t" (click)="open.set(false)">
            <app-icon name="close" [size]="20" />
          </button>
        </header>

        <div #log class="log" aria-live="polite">
          <p class="disclaimer">
            {{
              'Pré-visualização: respostas preparadas, preenchidas com os dados deste portal. O assistente com inteligência artificial fica disponível numa fase seguinte.'
                | t
            }}
          </p>
          <div class="turn assistant">
            <p>{{ 'Olá! Posso ajudar com estas perguntas:' | t }}</p>
          </div>
          @for (turn of turns(); track $index) {
            <div class="turn" [class]="turn.from">
              <p>{{ turn.text }}</p>
              @if (turn.bullets; as bullets) {
                <ul>
                  @for (item of bullets; track item) {
                    <li>{{ item }}</li>
                  }
                </ul>
              }
              @if (turn.link; as link) {
                <a class="btn btn-soft btn-sm" [routerLink]="link.url" (click)="open.set(false)">
                  {{ link.label }}<app-icon name="arrow" [size]="15" />
                </a>
              }
            </div>
          }
          @if (thinking()) {
            <div class="turn assistant dots" [attr.aria-label]="'A escrever…' | t"><i></i><i></i><i></i></div>
          }
          <div class="chips">
            @for (topic of topics(); track topic) {
              <button type="button" [disabled]="thinking()" (click)="ask(topic)">{{ questions[topic] | t }}</button>
            }
          </div>
        </div>

        <form (submit)="typed($event, box)">
          <input #box class="input" [placeholder]="'Escreva a sua pergunta…' | t" [attr.aria-label]="'Pergunta' | t" />
          <button type="submit" class="btn btn-primary btn-icon" [attr.aria-label]="'Enviar' | t" [disabled]="thinking()">
            <app-icon name="send" [size]="17" />
          </button>
        </form>
      </section>
    }

    <button type="button" class="fab" [class.on]="open()" [attr.aria-expanded]="open()" (click)="open.set(!open())">
      <app-icon [name]="open() ? 'close' : 'sparkle'" [size]="22" />
      @if (!open()) {
        <span>{{ 'Assistente' | t }}</span>
      }
    </button>
  `,
  styles: `
    :host {
      position: fixed;
      right: 24px;
      bottom: 24px;
      z-index: 30;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 12px;
    }
    .fab {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 50px;
      padding: 0 20px 0 16px;
      border: 0;
      border-radius: 999px;
      background: linear-gradient(135deg, #1c2030, var(--ink));
      color: var(--white);
      font-weight: 600;
      box-shadow:
        0 0 0 1px rgb(255 255 255 / 8%) inset,
        var(--shadow-lg);
      cursor: pointer;
      transition: transform 0.15s;
    }
    .fab app-icon {
      color: #ff7a93;
    }
    .fab:hover {
      transform: translateY(-2px);
    }
    .fab.on {
      width: 50px;
      padding: 0;
      justify-content: center;
    }
    .fab.on app-icon {
      color: var(--white);
    }
    .panel {
      display: flex;
      flex-direction: column;
      width: min(390px, calc(100vw - 32px));
      height: min(560px, calc(100vh - 130px));
      border: 1px solid var(--line);
      border-radius: 20px;
      background: var(--white);
      box-shadow: var(--shadow-lg);
      overflow: hidden;
      animation: rise 0.25s ease-out;
    }
    header {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 14px 12px 14px 16px;
      background:
        radial-gradient(120% 140% at 0% 0%, rgb(217 4 43 / 45%), transparent 60%),
        var(--ink);
      color: var(--white);
    }
    header div {
      display: flex;
      flex: 1;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 8px;
    }
    .spark {
      display: inline-flex;
      padding: 8px;
      border-radius: 12px;
      background: rgb(255 255 255 / 12%);
    }
    .tag {
      padding: 1px 8px;
      border: 1px solid rgb(255 255 255 / 35%);
      border-radius: 999px;
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    header button {
      display: inline-flex;
      padding: 6px;
      border: 0;
      border-radius: 8px;
      background: none;
      color: rgb(255 255 255 / 75%);
      cursor: pointer;
    }
    header button:hover {
      background: rgb(255 255 255 / 14%);
      color: var(--white);
    }
    .log {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 10px;
      padding: 14px;
      overflow-y: auto;
      background: var(--canvas);
    }
    .disclaimer {
      padding: 8px 12px;
      border: 1px dashed var(--line-strong);
      border-radius: 10px;
      font-size: 12px;
      color: var(--muted);
    }
    .turn {
      display: grid;
      gap: 8px;
      justify-items: start;
      max-width: 90%;
      padding: 10px 13px;
      border-radius: 14px 14px 14px 4px;
      background: var(--white);
      box-shadow: var(--shadow-sm);
      font-size: 14px;
      animation: rise 0.2s ease-out;
    }
    .turn.user {
      align-self: flex-end;
      border-radius: 14px 14px 4px 14px;
      background: var(--ink);
      color: var(--white);
    }
    ul {
      display: grid;
      gap: 4px;
      margin: 0;
      padding-left: 18px;
    }
    .dots {
      display: flex;
      gap: 4px;
      padding: 14px;
    }
    .dots i {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--muted);
      animation: blink 1s infinite;
    }
    .dots i:nth-child(2) {
      animation-delay: 0.15s;
    }
    .dots i:nth-child(3) {
      animation-delay: 0.3s;
    }
    @keyframes blink {
      50% {
        opacity: 0.25;
      }
    }
    .chips {
      display: grid;
      gap: 6px;
      justify-items: start;
      margin-top: 4px;
    }
    .chips button {
      padding: 7px 12px;
      border: 1px solid var(--line-strong);
      border-radius: 999px;
      background: var(--white);
      font-size: 13px;
      font-weight: 600;
      text-align: left;
      cursor: pointer;
      transition:
        border-color 0.15s,
        background-color 0.15s;
    }
    .chips button:hover:not(:disabled) {
      border-color: var(--red);
      background: var(--red-tint);
    }
    form {
      display: flex;
      gap: 8px;
      padding: 12px;
      border-top: 1px solid var(--line);
    }
    form .btn-icon {
      width: 42px;
      min-height: 42px;
    }
    @media (max-width: 520px) {
      :host {
        right: 16px;
        bottom: 16px;
      }
    }
  `,
})
export class Assistant {
  private readonly session = inject(Session);
  private readonly projects = inject(ProjectRepository);
  private readonly i18n = inject(I18n);
  private readonly log = viewChild<ElementRef<HTMLElement>>('log');

  protected readonly questions = QUESTIONS;
  protected readonly open = signal(false);
  protected readonly thinking = signal(false);
  protected readonly turns = signal<Turn[]>([]);
  protected readonly topics = computed<Topic[]>(() =>
    this.session.isStaff() ? ['queue', 'totals', 'process'] : ['documents', 'status', 'process'],
  );

  protected typed(event: Event, box: HTMLInputElement): void {
    event.preventDefault();
    const question = box.value.trim();
    if (!question || this.thinking()) return;
    box.value = '';
    const topic = KEYWORDS.find(([candidate, pattern]) => this.topics().includes(candidate) && pattern.test(question));
    void this.respond(question, topic?.[0] ?? null);
  }

  protected ask(topic: Topic): void {
    void this.respond(this.i18n.t(QUESTIONS[topic]), topic);
  }

  private async respond(question: string, topic: Topic | null): Promise<void> {
    this.turns.update((list) => [...list, { from: 'user', text: question }]);
    this.thinking.set(true);
    this.scrollDown();
    const [reply] = await Promise.all([
      topic ? this.answer(topic) : this.fallback(),
      new Promise((resolve) => setTimeout(resolve, THINKING_MS)),
    ]);
    this.turns.update((list) => [...list, { from: 'assistant', ...reply }]);
    this.thinking.set(false);
    this.scrollDown();
  }

  private scrollDown(): void {
    setTimeout(() => this.log()?.nativeElement.scrollTo({ top: 1e6, behavior: 'smooth' }));
  }

  private fallback(): Reply {
    return {
      text: this.i18n.t(
        'Nesta pré-visualização só consigo responder às perguntas sugeridas. Escolha uma delas, ou envie uma mensagem à APIEX a partir do projecto.',
      ),
    };
  }

  private async answer(topic: Topic): Promise<Reply> {
    const t = (key: string, params?: Record<string, string | number>) => this.i18n.t(key, params);
    switch (topic) {
      case 'documents':
        return {
          text: t('Para um projecto de investimento, o portal pede estes documentos (PDF ou Word, até 30 MB cada):'),
          bullets: requiredDocuments('investment').map((category) => t(category)),
          link: { label: t('Submeter projecto'), url: '/investimentos/submeter' },
        };
      case 'process':
        return {
          text: t('A aprovação segue estes passos:'),
          bullets: [
            t('Submete o projecto com os dados e os documentos.'),
            t('Um supervisor da APIEX atribui-o a um técnico.'),
            t('O técnico analisa e pode comentar campos ou documentos e pedir correcções.'),
            t('Corrige, responde aos comentários e reenvia.'),
            t('A APIEX aprova ou rejeita, e é notificado da decisão.'),
          ],
        };
      case 'status': {
        const entity = this.session.entity();
        const list = entity ? await this.projects.listByEntity(entity.id) : [];
        if (!list.length) return { text: t('Ainda não tem projectos.') };
        const waiting = list.filter((p) => p.status === 'changes_requested' || p.status === 'draft');
        return {
          text: t('Tem {n} projectos. Por estado:', { n: list.length }),
          bullets: [
            ...countBy(list.map((p) => p.status)).map(([status, n]) => `${t(PROJECT_STATUS_LABEL[status])}: ${n}`),
            ...(waiting.length ? [t('À espera de uma acção sua: {n}', { n: waiting.length })] : []),
          ],
          link: { label: t('Meus investimentos'), url: '/investimentos/meus' },
        };
      }
      case 'queue': {
        const me = this.session.user()!.id;
        const open = (await this.projects.listSubmitted()).filter((p) => OPEN_STATUSES.includes(p.status));
        const mine = open.filter((p) => p.assigneeId === me && p.status !== 'changes_requested');
        const unassigned = open.filter((p) => !p.assigneeId);
        const bullets = [
          ...mine.map((p) => `${p.code} · ${p.details.title} (${t(PROJECT_STATUS_LABEL[p.status])})`),
          ...(this.session.isSupervisor()
            ? unassigned.map((p) => `${p.code} · ${p.details.title} (${t('Por atribuir')})`)
            : []),
        ];
        return bullets.length
          ? {
              text: t('Estes projectos aguardam uma acção sua:'),
              bullets,
              link: { label: t('Projectos'), url: '/admin/projectos' },
            }
          : { text: t('Não tem projectos à espera de uma acção sua.') };
      }
      case 'totals': {
        const approved = await this.projects.listApproved();
        const total = approved.reduce((sum, p) => sum + p.investmentUsd, 0);
        const byProvince = new Map<string, number>();
        for (const p of approved) byProvince.set(p.province, (byProvince.get(p.province) ?? 0) + p.investmentUsd);
        const top = [...byProvince].sort((a, b) => b[1] - a[1]).slice(0, 3);
        return {
          text: t('Há {n} projectos aprovados, num total de {total}. As províncias com mais investimento:', {
            n: approved.length,
            total: this.i18n.usd(total),
          }),
          bullets: top.map(([province, value]) => `${province}: ${this.i18n.usd(value)}`),
          link: { label: t('Mapa'), url: '/mapa' },
        };
      }
    }
  }
}

function countBy<T extends string>(values: T[]): [T, number][] {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts];
}
