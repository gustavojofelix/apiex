import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Session } from '../../core/auth/session';
import { PROJECT_EVENT_LABEL } from '../../core/catalog';
import {
  AuthRepository,
  DataError,
  EntityRepository,
  MessageRepository,
  ProjectRepository,
  ReviewDecision,
} from '../../core/data/repositories';
import { I18N_PIPES, I18n } from '../../core/i18n/i18n';
import { Message, MessageAnchor, Project } from '../../core/models';
import {
  FieldDef,
  PROJECT_SECTIONS,
  PROPONENTS_KEY,
  SectionDef,
  SectionId,
  appliesTo,
  fieldKey,
} from '../../core/project-schema';
import { CommentThread } from '../../shared/comment-thread';
import { Icon, IconName } from '../../shared/icon';
import { load } from '../../shared/load';
import { Overlay } from '../../shared/overlay';
import { Loading, PageHeader, StatusBadge } from '../../shared/ui';
import { fieldValue } from './field-value';

const threadKey = (anchor: MessageAnchor) => `${anchor.kind}:${anchor.key}`;

type TabId = SectionId | 'documents' | 'history';

const DECISION_DONE: Record<ReviewDecision, string> = {
  in_review: 'Análise iniciada.',
  changes_requested: 'Correcções pedidas ao investidor.',
  approved: 'Projecto aprovado.',
  rejected: 'Projecto rejeitado.',
};

const SECTION_ICON: Record<string, IconName> = { representative: 'person', company: 'business', details: 'chart' };

const TABS: { id: TabId; label: string; icon: IconName }[] = [
  ...PROJECT_SECTIONS.map((section) => ({
    id: section.id,
    label: section.title,
    icon: SECTION_ICON[section.id] ?? 'info',
  })),
  { id: 'documents', label: 'Documentos', icon: 'folder' },
  { id: 'history', label: 'Histórico', icon: 'history' },
];

/** Tab on which the field or document of a comment is shown. */
const tabOf = (anchor: MessageAnchor): TabId =>
  anchor.kind === 'document' ? 'documents' : (anchor.key.split('.')[0] as SectionId);

/**
 * Project record, generated from the form schema. Investors see their own
 * projects; with the route data `staff: true` it is the review screen, where
 * APIEX comments on each field and document, and decides.
 */
@Component({
  selector: 'app-project-detail',
  imports: [RouterLink, PageHeader, Loading, StatusBadge, Icon, CommentThread, ...I18N_PIPES],
  templateUrl: './project-detail.html',
  styleUrl: './project-detail.scss',
})
export class ProjectDetail {
  private readonly projects = inject(ProjectRepository);
  private readonly entities = inject(EntityRepository);
  private readonly messageRepo = inject(MessageRepository);
  private readonly auth = inject(AuthRepository);
  private readonly i18n = inject(I18n);
  protected readonly overlay = inject(Overlay);
  protected readonly session = inject(Session);

  private readonly route = inject(ActivatedRoute).snapshot;
  private readonly id = this.route.paramMap.get('id') ?? '';
  /** Route data: true in the backoffice. */
  protected readonly staff = this.route.data['staff'] === true;

  protected readonly sections = PROJECT_SECTIONS;
  protected readonly tabs = TABS;
  protected readonly tab = signal<TabId>('representative');
  protected readonly proponentsKey = PROPONENTS_KEY;
  protected readonly eventLabel = PROJECT_EVENT_LABEL;
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  /** Anchors whose comment box the reviewer has opened. */
  private readonly composing = signal<ReadonlySet<string>>(new Set());

  protected readonly data = load(async () => {
    const project = await this.projects.get(this.id);
    if (!project || project.status === 'draft') return null;
    // An investor may only open projects of their own entity.
    if (!this.staff && project.entityId !== this.session.entity()?.id) return null;
    const [entity, messages, team] = await Promise.all([
      this.entities.get(project.entityId),
      this.messageRepo.listByProject(project.id),
      this.staff ? this.auth.listStaff() : [],
    ]);
    void this.markRead(project, messages);
    // On first load, open the tab that has something waiting for an answer.
    if (this.data.value() === undefined) {
      const open = messages.find((m) => m.anchor && !m.resolved);
      if (open) this.tab.set(tabOf(open.anchor!));
    }
    return { project, entity, messages, team };
  });

  protected readonly backLink = computed(() => (this.staff ? '/admin/projectos' : '/investimentos/meus'));

  private readonly project = computed(() => this.data.value()?.project ?? null);

  protected readonly underReview = computed(() => {
    const status = this.project()?.status;
    return status === 'pending' || status === 'in_review';
  });

  protected readonly decided = computed(() => {
    const status = this.project()?.status;
    return status === 'approved' || status === 'rejected';
  });

  /** The assigned technician and supervisors act on a project; other technicians only read it. */
  protected readonly canAct = computed(() => {
    const user = this.session.user();
    return this.staff && !!user && (this.session.isSupervisor() || this.project()?.assigneeId === user.id);
  });

  protected readonly canComment = computed(() => this.canAct() && this.underReview());
  /** Both sides may answer an existing thread until the project is decided. */
  protected readonly canReply = computed(() => !this.decided() && (!this.staff || this.canAct()));

  protected readonly technicians = computed(() =>
    (this.data.value()?.team ?? []).filter((user) => user.staffLevel === 'technician'),
  );

  protected readonly assigneeName = computed(() => {
    const id = this.project()?.assigneeId;
    return this.data.value()?.team.find((user) => user.id === id)?.name ?? '';
  });

  private readonly threads = computed(() => {
    const threads = new Map<string, Message[]>();
    for (const message of this.data.value()?.messages ?? []) {
      if (!message.anchor) continue;
      const key = threadKey(message.anchor);
      threads.set(key, [...(threads.get(key) ?? []), message]);
    }
    return threads;
  });

  protected readonly openComments = computed(
    () => [...this.threads().values()].filter((thread) => thread.some((m) => !m.resolved)).length,
  );

  /** Open comment threads per tab, for the badges. */
  protected readonly openByTab = computed(() => {
    const counts: Partial<Record<TabId, number>> = {};
    for (const thread of this.threads().values()) {
      if (!thread.some((m) => !m.resolved)) continue;
      const id = tabOf(thread[0].anchor!);
      counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  });

  protected readonly generalMessages = computed(
    () => (this.data.value()?.messages ?? []).filter((m) => !m.anchor).length,
  );

  /** Arrow keys move between tabs, as in any tab list. */
  protected step(delta: number, event: Event): void {
    const index = TABS.findIndex((item) => item.id === this.tab());
    const next = TABS[(index + delta + TABS.length) % TABS.length];
    this.tab.set(next.id);
    const buttons = (event.currentTarget as HTMLElement).parentElement!.querySelectorAll('button');
    (buttons[TABS.indexOf(next)] as HTMLElement).focus();
  }

  protected fieldsOf(section: SectionDef, project: Project): FieldDef[] {
    return section.fields.filter((field) => appliesTo(field, project.details.type) && field.kind !== 'currency');
  }

  protected key(section: SectionDef, field: FieldDef): string {
    return fieldKey(section, field);
  }

  protected value(section: SectionDef, field: FieldDef, project: Project): string {
    return fieldValue(field, project[section.id] as unknown as Record<string, unknown>, this.i18n);
  }

  protected thread(kind: MessageAnchor['kind'], key: string): Message[] {
    return this.threads().get(threadKey({ kind, key })) ?? EMPTY;
  }

  protected isOpen(kind: MessageAnchor['kind'], key: string): boolean {
    return this.thread(kind, key).some((m) => !m.resolved);
  }

  /** Whether to show the thread under a row: it has comments, or the reviewer is writing the first. */
  protected shows(kind: MessageAnchor['kind'], key: string): boolean {
    return this.thread(kind, key).length > 0 || this.composing().has(threadKey({ kind, key }));
  }

  protected toggle(kind: MessageAnchor['kind'], key: string): void {
    const id = threadKey({ kind, key });
    this.composing.update((set) => {
      const next = new Set(set);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected comment(anchor: MessageAnchor, body: string): Promise<void> {
    return this.run(() => this.messageRepo.send(this.id, this.session.user()!, body, anchor), 'Comentário enviado.');
  }

  protected resolve(anchor: MessageAnchor, resolved: boolean): Promise<void> {
    return this.run(() => this.messageRepo.setResolved(this.id, anchor, resolved));
  }

  protected assign(assigneeId: string): Promise<void> {
    if (!assigneeId) return Promise.resolve();
    return this.run(() => this.projects.assign(this.id, assigneeId, this.session.user()!), 'Projecto atribuído.');
  }

  protected decide(decision: ReviewDecision, note: HTMLTextAreaElement): Promise<void> {
    return this.run(async () => {
      await this.projects.review(this.id, decision, note.value.trim(), this.session.user()!);
      note.value = '';
    }, DECISION_DONE[decision]);
  }

  private async run(action: () => Promise<unknown>, done?: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
      await this.data.reload();
      if (done) this.overlay.toast(done);
    } catch (error) {
      this.error.set(error instanceof DataError ? error.message : 'Não foi possível guardar. Tente novamente.');
    } finally {
      this.busy.set(false);
    }
  }

  /** Opening the project counts as reading its review comments. */
  private async markRead(project: Project, messages: Message[]): Promise<void> {
    const user = this.session.user();
    if (!user || !messages.some((m) => m.anchor && !m.readBy.includes(user.id))) return;
    // A technician who is only reading someone else's project does not take part in its conversation.
    if (this.staff && !this.session.isSupervisor() && project.assigneeId !== user.id) return;
    await this.messageRepo.markRead(this.id, user.id);
    await this.session.refreshUnreadMessages();
  }
}

const EMPTY: Message[] = [];
