import { Injectable, inject } from '@angular/core';
import {
  AppNotification,
  Declaration,
  DeclarationInput,
  Entity,
  EntityRegistration,
  EntityStatus,
  EventItem,
  Faq,
  Fee,
  FileRef,
  LocalizedText,
  NewsItem,
  Project,
  ProjectDraft,
  ProjectStatus,
  User,
} from '../../models';
import {
  AuthRepository,
  ContentRepository,
  DataError,
  DeclarationRepository,
  EntityRepository,
  NotificationRepository,
  ProjectRepository,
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

function find<T extends { id: string }>(items: T[], id: string): T {
  const item = items.find((i) => i.id === id);
  if (!item) throw new DataError('Registo não encontrado.');
  return item;
}

const STATUS_TEXT: Record<ProjectStatus, LocalizedText> = {
  draft: { pt: 'Rascunho', en: 'Draft' },
  pending: { pt: 'Pendente', en: 'Pending' },
  in_review: { pt: 'Em análise', en: 'Under review' },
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

  async uploadDocument(file: File): Promise<FileRef> {
    // The demo keeps only the metadata; the content is discarded.
    await this.db.read();
    return toFileRef(file);
  }

  saveDraft(draft: ProjectDraft): Promise<Project> {
    return this.db.write((data) => {
      const { id, ...fields } = draft;
      if (id) {
        const project = find(data.projects, id);
        if (project.status !== 'draft') throw new DataError('Este projecto já foi submetido.');
        Object.assign(project, fields, { updatedAt: now() });
        return project;
      }
      const project: Project = {
        ...fields,
        id: newId(),
        code: '',
        status: 'draft',
        history: [],
        createdAt: now(),
        updatedAt: now(),
      };
      data.projects.push(project);
      return project;
    });
  }

  submit(id: string, actor: string): Promise<Project> {
    return this.db.write((data) => {
      const project = find(data.projects, id);
      if (project.status !== 'draft') throw new DataError('Este projecto já foi submetido.');
      const entity = find(data.entities, project.entityId);
      if (entity.status !== 'approved') {
        throw new DataError('O registo da entidade ainda não foi aprovado.');
      }
      const lastCode = Math.max(1000, ...data.projects.map((p) => Number(p.code) || 0));
      project.code = String(lastCode + 1);
      project.status = 'pending';
      project.updatedAt = now();
      project.history.push({ at: now(), status: 'pending', actor, note: '' });
      notify(
        data,
        staffUsers(data),
        { pt: 'Novo projecto submetido', en: 'New project submitted' },
        { pt: `${project.details.title} (${entity.name})`, en: `${project.details.title} (${entity.name})` },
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

  setStatus(id: string, status: ProjectStatus, note: string, actor: string): Promise<Project> {
    return this.db.write((data) => {
      const project = find(data.projects, id);
      project.status = status;
      project.updatedAt = now();
      project.history.push({ at: now(), status, actor, note });
      const label = STATUS_TEXT[status];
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
      const declaration: Declaration = { ...input, id: newId(), createdAt: now() };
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
