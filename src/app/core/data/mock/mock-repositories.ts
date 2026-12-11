import { Injectable, inject } from '@angular/core';
import { OPEN_STATUSES } from '../../catalog';
import { toUsd } from '../../money';
import {
  AppNotification,
  ApprovedProject,
  Conversation,
  Currency,
  Declaration,
  DeclarationInput,
  Entity,
  EntityRegistration,
  EntityStatus,
  EventItem,
  ExchangeRate,
  Faq,
  Fee,
  FileRef,
  LibraryDocument,
  LocalizedText,
  Message,
  MessageAnchor,
  NewsItem,
  Project,
  ProjectDraft,
  ProjectEventType,
  ProjectStatus,
  User,
} from '../../models';
import { sameAnchor } from '../../project-schema';
import {
  AuthRepository,
  ContentRepository,
  DataError,
  DeclarationRepository,
  EntityRepository,
  MessageRepository,
  NotificationRepository,
  ProjectRepository,
  ReviewDecision,
} from '../repositories';
import { MockData, MockDb, MockUser, newId } from './mock-db';

const SESSION_KEY = 'apiex.mock.session';

const now = () => new Date().toISOString();

const toUser = ({ password: _password, ...user }: MockUser): User => user;

export function toFileRef(file: File): FileRef {
  return { name: file.name, size: file.size, type: file.type, uploadedAt: now() };
}

function notify(
  data: MockData,
  userIds: string[],
  title: LocalizedText,
  body: LocalizedText,
  link: string,
): void {
  for (const userId of userIds) {
    data.notifications.push({ id: newId(), userId, title, body, link, read: false, createdAt: now() });
  }
}

const usersOfEntity = (data: MockData, entityId: string) =>
  data.users.filter((u) => u.entityId === entityId).map((u) => u.id);

const staffUsers = (data: MockData) => data.users.filter((u) => u.role === 'staff').map((u) => u.id);

const supervisors = (data: MockData) =>
  data.users.filter((u) => u.staffLevel === 'supervisor').map((u) => u.id);

const isSupervisor = (user: User) => user.staffLevel === 'supervisor';

/** The people at APIEX who follow a project: its technician, or the supervisors while unassigned. */
const reviewersOf = (data: MockData, project: Project) =>
  project.assigneeId ? [project.assigneeId] : supervisors(data);

function record(project: Project, type: ProjectEventType, status: ProjectStatus, actor: User, note: string): void {
  project.status = status;
  project.updatedAt = now();
  project.history.push({ at: now(), type, status, actorId: actor.id, actor: actor.name, note });
}

const hasOpenComments = (data: MockData, projectId: string) =>
  data.messages.some((m) => m.projectId === projectId && m.anchor && !m.resolved);

function find<T extends { id: string }>(items: T[], id: string): T {
  const item = items.find((i) => i.id === id);
  if (!item) throw new DataError('Registo não encontrado.');
  return item;
}

const STATUS_TEXT: Record<ProjectStatus, LocalizedText> = {
  draft: { pt: 'Rascunho', en: 'Draft' },
  pending: { pt: 'Pendente', en: 'Pending' },
  in_review: { pt: 'Em análise', en: 'Under review' },
  changes_requested: { pt: 'Correcções pedidas', en: 'Changes requested' },
  approved: { pt: 'Aprovado', en: 'Approved' },
  rejected: { pt: 'Rejeitado', en: 'Rejected' },
};

@Injectable()
export class MockAuthRepository extends AuthRepository {
  private readonly db = inject(MockDb);

  async restore(): Promise<User | null> {
    const userId = localStorage.getItem(SESSION_KEY);
    if (!userId) return null;
    const { users } = await this.db.read();
    const user = users.find((u) => u.id === userId);
    return user ? toUser(user) : null;
  }

  async signIn(emailOrTaxId: string, password: string): Promise<User> {
    const identifier = emailOrTaxId.trim().toLowerCase();
    const { users, entities } = await this.db.read();
    const user = users.find((u) => {
      if (u.email.toLowerCase() === identifier) return true;
      const entity = entities.find((e) => e.id === u.entityId);
      return !!entity && entity.kind === 'national' && entity.taxId === identifier;
    });
    // Same message for unknown account and wrong password, so accounts cannot be enumerated.
    if (!user || user.password !== password) {
      throw new DataError('E-mail, NUIT ou palavra-passe incorrectos.');
    }
    localStorage.setItem(SESSION_KEY, user.id);
    return toUser(user);
  }

  async signOut(): Promise<void> {
    localStorage.removeItem(SESSION_KEY);
  }

  async registerEntity(input: EntityRegistration): Promise<void> {
    await this.db.write((data) => {
      const email = input.email.trim().toLowerCase();
      if (data.users.some((u) => u.email.toLowerCase() === email)) {
        throw new DataError('Já existe uma conta com este e-mail.');
      }
      if (data.entities.some((e) => e.taxId === input.taxId.trim())) {
        throw new DataError('Já existe uma entidade com esta identificação fiscal.');
      }
      const { contactName, password, proofDocument, ...fields } = input;
      const entity: Entity = {
        ...fields,
        id: newId(),
        email,
        taxId: input.taxId.trim(),
        proofDocument: toFileRef(proofDocument),
        status: 'pending',
        statusNote: '',
        createdAt: now(),
      };
      data.entities.push(entity);
      data.users.push({
        id: newId(),
        role: 'investor',
        staffLevel: null,
        name: contactName,
        email,
        phone: input.phone,
        entityId: entity.id,
        password,
      });
      notify(
        data,
        staffUsers(data),
        { pt: 'Novo registo de entidade', en: 'New entity registration' },
        { pt: `${entity.name} aguarda aprovação.`, en: `${entity.name} is awaiting approval.` },
        '/admin/entidades',
      );
    });
  }

  async requestPasswordReset(_email: string): Promise<void> {
    // Nothing is sent in the demo. The caller shows the same confirmation either way.
    await this.db.read();
  }

  updateProfile(userId: string, patch: Pick<User, 'name' | 'phone'>): Promise<User> {
    return this.db.write((data) => {
      const user = find(data.users, userId);
      user.name = patch.name;
      user.phone = patch.phone;
      return toUser(user);
    });
  }

  async listStaff(): Promise<User[]> {
    return (await this.db.read()).users
      .filter((u) => u.role === 'staff')
      .map(toUser)
      .sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  }
}

@Injectable()
export class MockEntityRepository extends EntityRepository {
  private readonly db = inject(MockDb);

  async get(id: string): Promise<Entity | null> {
    return (await this.db.read()).entities.find((e) => e.id === id) ?? null;
  }

  async listDirectory(): Promise<Entity[]> {
    return (await this.db.read()).entities
      .filter((e) => e.status === 'approved')
      .sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  }

  async listAll(): Promise<Entity[]> {
    return (await this.db.read()).entities.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  setStatus(id: string, status: EntityStatus, note: string): Promise<Entity> {
    return this.db.write((data) => {
      const entity = find(data.entities, id);
      entity.status = status;
      entity.statusNote = note;
      const approved = status === 'approved';
      notify(
        data,
        usersOfEntity(data, id),
        approved
          ? { pt: 'Registo aprovado', en: 'Registration approved' }
          : { pt: 'Registo rejeitado', en: 'Registration rejected' },
        approved
          ? { pt: 'Já pode submeter projectos.', en: 'You can now submit projects.' }
          : { pt: note, en: note },
        '/perfil',
      );
      return entity;
    });
  }
}

@Injectable()
export class MockProjectRepository extends ProjectRepository {
  private readonly db = inject(MockDb);

  async get(id: string): Promise<Project | null> {
    return (await this.db.read()).projects.find((p) => p.id === id) ?? null;
  }

  async listByEntity(entityId: string): Promise<Project[]> {
    return (await this.db.read()).projects
      .filter((p) => p.entityId === entityId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async listSubmitted(): Promise<Project[]> {
    return (await this.db.read()).projects
      .filter((p) => p.status !== 'draft')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async listApproved(): Promise<ApprovedProject[]> {
    return (await this.db.read()).projects.flatMap((p) => {
      const approval = p.history.find((event) => event.type === 'approved');
      if (p.status !== 'approved' || !approval) return [];
      const d = p.details;
      return [
        {
          province: d.province,
          sector: d.sector,
          type: d.type,
          investmentUsd: d.investmentUsd ?? 0,
          jobs: d.jobs ?? 0,
          approvedAt: approval.at,
          latitude: d.latitude,
          longitude: d.longitude,
        },
      ];
    });
  }

  async uploadDocument(file: File): Promise<FileRef> {
    // The demo keeps only the metadata; the content is discarded.
    await this.db.read();
    return toFileRef(file);
  }

  saveDraft(draft: ProjectDraft): Promise<Project> {
    return this.db.write((data) => {
      const { id, ...fields } = draft;
      const existing = id ? find(data.projects, id) : null;
      if (existing && existing.status !== 'draft' && existing.status !== 'changes_requested') {
        throw new DataError('Este projecto já foi submetido.');
      }
      // The dollar reference is fixed when the amount is entered; a later rate change does not move it.
      const { investmentAmount: amount, investmentCurrency: currency } = fields.details;
      const before = existing?.details;
      const unchanged =
        !!before && before.investmentAmount === amount && before.investmentCurrency === currency;
      fields.details.investmentUsd = unchanged
        ? before.investmentUsd
        : amount == null
          ? null
          : toUsd(amount, currency, data.rates);
      if (existing) {
        // A project under correction keeps its place in the workflow: only the content changes.
        const step = existing.status === 'draft' ? fields.step : existing.step;
        Object.assign(existing, fields, { step, updatedAt: now() });
        return existing;
      }
      const project: Project = {
        ...fields,
        id: newId(),
        code: '',
        status: 'draft',
        assigneeId: null,
        history: [],
        createdAt: now(),
        updatedAt: now(),
      };
      data.projects.push(project);
      return project;
    });
  }

  submit(id: string, actor: User): Promise<Project> {
    return this.db.write((data) => {
      const project = find(data.projects, id);
      const entity = find(data.entities, project.entityId);
      const label = `${project.details.title} (${entity.name})`;
      if (project.status === 'changes_requested') {
        record(project, 'resubmitted', 'in_review', actor, '');
        notify(
          data,
          reviewersOf(data, project),
          { pt: `Projecto ${project.code}: correcções enviadas`, en: `Project ${project.code}: corrections sent` },
          { pt: label, en: label },
          `/admin/projectos/${project.id}`,
        );
        return project;
      }
      if (project.status !== 'draft') throw new DataError('Este projecto já foi submetido.');
      if (entity.status !== 'approved') {
        throw new DataError('O registo da entidade ainda não foi aprovado.');
      }
      const lastCode = Math.max(1000, ...data.projects.map((p) => Number(p.code) || 0));
      project.code = String(lastCode + 1);
      record(project, 'submitted', 'pending', actor, '');
      notify(
        data,
        supervisors(data),
        { pt: 'Novo projecto por atribuir', en: 'New project to assign' },
        { pt: label, en: label },
        `/admin/projectos/${project.id}`,
      );
      return project;
    });
  }

  async deleteDraft(id: string): Promise<void> {
    await this.db.write((data) => {
      const project = find(data.projects, id);
      if (project.status !== 'draft') throw new DataError('Só é possível eliminar rascunhos.');
      data.projects = data.projects.filter((p) => p.id !== id);
    });
  }

  assign(id: string, assigneeId: string, actor: User): Promise<Project> {
    return this.db.write((data) => {
      if (!isSupervisor(actor)) throw new DataError('Só um supervisor pode atribuir projectos.');
      const project = find(data.projects, id);
      if (!OPEN_STATUSES.includes(project.status)) {
        throw new DataError('Este projecto já tem decisão.');
      }
      const assignee = find(data.users, assigneeId);
      if (assignee.role !== 'staff') throw new DataError('Registo não encontrado.');
      project.assigneeId = assignee.id;
      // The note keeps who received the project, so reassignments stay visible in the trail.
      record(project, 'assigned', project.status, actor, assignee.name);
      notify(
        data,
        [assignee.id],
        { pt: `Projecto atribuído: ${project.code}`, en: `Project assigned: ${project.code}` },
        { pt: project.details.title, en: project.details.title },
        `/admin/projectos/${project.id}`,
      );
      return project;
    });
  }

  review(id: string, decision: ReviewDecision, note: string, actor: User): Promise<Project> {
    return this.db.write((data) => {
      const project = find(data.projects, id);
      if (!isSupervisor(actor) && project.assigneeId !== actor.id) {
        throw new DataError('Só o técnico responsável ou um supervisor pode decidir este projecto.');
      }
      const from: ProjectStatus[] = decision === 'in_review' ? ['pending'] : ['pending', 'in_review'];
      if (!from.includes(project.status)) {
        throw new DataError('O estado actual do projecto não permite esta acção.');
      }
      const open = hasOpenComments(data, id);
      if (decision === 'approved' && open) {
        throw new DataError('Resolva os comentários em aberto antes de aprovar.');
      }
      if (decision === 'changes_requested' && !open && !note) {
        throw new DataError('Comente pelo menos um campo ou escreva uma nota antes de pedir correcções.');
      }
      if (decision === 'rejected' && !note) throw new DataError('Indique o motivo da rejeição.');
      record(project, decision === 'in_review' ? 'review_started' : decision, decision, actor, note);
      const label = STATUS_TEXT[decision];
      notify(
        data,
        usersOfEntity(data, project.entityId),
        {
          pt: `Projecto ${project.code}: ${label.pt.toLowerCase()}`,
          en: `Project ${project.code}: ${label.en.toLowerCase()}`,
        },
        { pt: note || project.details.title, en: note || project.details.title },
        `/investimentos/${project.id}`,
      );
      return project;
    });
  }
}

@Injectable()
export class MockDeclarationRepository extends DeclarationRepository {
  private readonly db = inject(MockDb);

  async listByEntity(entityId: string): Promise<Declaration[]> {
    return (await this.db.read()).declarations
      .filter((d) => d.entityId === entityId)
      .sort((a, b) => b.year - a.year);
  }

  create(input: DeclarationInput): Promise<Declaration> {
    return this.db.write((data) => {
      const duplicate = data.declarations.some(
        (d) => d.projectId === input.projectId && d.year === input.year,
      );
      if (duplicate) throw new DataError('Já existe uma declaração deste projecto para esse ano.');
      const declaration: Declaration = {
        ...input,
        id: newId(),
        realisedUsd: toUsd(input.realisedAmount, input.realisedCurrency, data.rates),
        createdAt: now(),
      };
      data.declarations.push(declaration);
      return declaration;
    });
  }
}

@Injectable()
export class MockContentRepository extends ContentRepository {
  private readonly db = inject(MockDb);

  async news(): Promise<NewsItem[]> {
    return (await this.db.read()).news.sort((a, b) => b.date.localeCompare(a.date));
  }

  async events(): Promise<EventItem[]> {
    return (await this.db.read()).events.sort((a, b) => b.startDate.localeCompare(a.startDate));
  }

  async faqs(): Promise<Faq[]> {
    return (await this.db.read()).faqs;
  }

  async fees(): Promise<Fee[]> {
    return (await this.db.read()).fees;
  }

  saveNews(item: Omit<NewsItem, 'id'> & { id?: string }): Promise<NewsItem> {
    return this.db.write((data) => upsert(data.news, item));
  }

  async deleteNews(id: string): Promise<void> {
    await this.db.write((data) => {
      data.news = data.news.filter((n) => n.id !== id);
    });
  }

  saveEvent(item: Omit<EventItem, 'id'> & { id?: string }): Promise<EventItem> {
    return this.db.write((data) => upsert(data.events, item));
  }

  async deleteEvent(id: string): Promise<void> {
    await this.db.write((data) => {
      data.events = data.events.filter((e) => e.id !== id);
    });
  }

  async library(): Promise<LibraryDocument[]> {
    return (await this.db.read()).library.sort(
      (a, b) => b.year - a.year || a.title.pt.localeCompare(b.title.pt, 'pt'),
    );
  }

  saveLibraryDocument(item: Omit<LibraryDocument, 'id'> & { id?: string }): Promise<LibraryDocument> {
    return this.db.write((data) => upsert(data.library, item));
  }

  async deleteLibraryDocument(id: string): Promise<void> {
    await this.db.write((data) => {
      data.library = data.library.filter((d) => d.id !== id);
    });
  }

  async rates(): Promise<ExchangeRate[]> {
    return (await this.db.read()).rates;
  }

  saveRate(currency: Currency, perUsd: number): Promise<ExchangeRate> {
    return this.db.write((data) => {
      const rate = data.rates.find((r) => r.currency === currency);
      if (!rate || currency === 'USD' || !(perUsd > 0)) throw new DataError('Valor inválido.');
      rate.perUsd = perUsd;
      rate.updatedAt = now();
      return rate;
    });
  }
}

@Injectable()
export class MockMessageRepository extends MessageRepository {
  private readonly db = inject(MockDb);

  async conversations(user: User): Promise<Conversation[]> {
    const data = await this.db.read();
    const names = new Map(data.entities.map((e) => [e.id, e.name]));
    return visibleProjects(data, user)
      .map((project): Conversation => {
        const messages = data.messages
          .filter((m) => m.projectId === project.id)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        return {
          projectId: project.id,
          code: project.code,
          title: project.details.title,
          entityName: names.get(project.entityId) ?? '',
          status: project.status,
          last: messages.at(-1) ?? null,
          unread: messages.filter((m) => !m.readBy.includes(user.id)).length,
        };
      })
      .sort((a, b) => (b.last?.createdAt ?? '').localeCompare(a.last?.createdAt ?? '') || b.code.localeCompare(a.code));
  }

  async unreadCount(user: User): Promise<number> {
    const data = await this.db.read();
    const ids = new Set(visibleProjects(data, user).map((p) => p.id));
    return data.messages.filter((m) => ids.has(m.projectId) && !m.readBy.includes(user.id)).length;
  }

  async listByProject(projectId: string): Promise<Message[]> {
    return (await this.db.read()).messages
      .filter((m) => m.projectId === projectId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  send(projectId: string, author: User, body: string, anchor: MessageAnchor | null): Promise<Message> {
    return this.db.write((data) => {
      find(data.projects, projectId);
      const text = body.trim();
      if (!text) throw new DataError('Escreva a mensagem.');
      const message: Message = {
        id: newId(),
        projectId,
        authorId: author.id,
        authorName: author.name,
        authorRole: author.role,
        body: text,
        anchor,
        resolved: false,
        readBy: [author.id],
        createdAt: now(),
      };
      // A new comment from APIEX reopens the thread on that field or document.
      if (anchor && author.role === 'staff') {
        for (const m of data.messages) {
          if (m.projectId === projectId && sameAnchor(m.anchor, anchor)) m.resolved = false;
        }
      }
      data.messages.push(message);
      return message;
    });
  }

  async markRead(projectId: string, userId: string): Promise<void> {
    await this.db.write((data) => {
      for (const m of data.messages) {
        if (m.projectId === projectId && !m.readBy.includes(userId)) m.readBy.push(userId);
      }
    });
  }

  async setResolved(projectId: string, anchor: MessageAnchor, resolved: boolean): Promise<void> {
    await this.db.write((data) => {
      for (const m of data.messages) {
        if (m.projectId === projectId && sameAnchor(m.anchor, anchor)) m.resolved = resolved;
      }
    });
  }
}

/** Submitted projects whose conversation a user takes part in. */
function visibleProjects(data: MockData, user: User): Project[] {
  const submitted = data.projects.filter((p) => p.status !== 'draft');
  if (user.role === 'investor') return submitted.filter((p) => p.entityId === user.entityId);
  return isSupervisor(user) ? submitted : submitted.filter((p) => p.assigneeId === user.id);
}

function upsert<T extends { id: string }>(items: T[], item: Omit<T, 'id'> & { id?: string }): T {
  if (item.id) {
    const existing = find(items, item.id);
    Object.assign(existing, item);
    return existing;
  }
  const created = { ...item, id: newId() } as T;
  items.push(created);
  return created;
}

@Injectable()
export class MockNotificationRepository extends NotificationRepository {
  private readonly db = inject(MockDb);

  async list(userId: string): Promise<AppNotification[]> {
    return (await this.db.read()).notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async markRead(id: string): Promise<void> {
    await this.db.write((data) => {
      find(data.notifications, id).read = true;
    });
  }

  async markAllRead(userId: string): Promise<void> {
    await this.db.write((data) => {
      for (const n of data.notifications) if (n.userId === userId) n.read = true;
    });
  }
}
