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
  NewsItem,
  Project,
  ProjectDraft,
  ProjectStatus,
  User,
} from '../models';

/**
 * Data-access contracts. Screens depend only on these; `provide-data.ts`
 * binds each one to an implementation (mock today, Supabase in phase 2).
 * Everything is Promise-based to match supabase-js.
 */

/** Thrown for failures the UI should show to the user; `message` is a Portuguese i18n key. */
export class DataError extends Error {}

export abstract class AuthRepository {
  /** Returns the user of a previously stored session, if any. */
  abstract restore(): Promise<User | null>;
  abstract signIn(emailOrTaxId: string, password: string): Promise<User>;
  abstract signOut(): Promise<void>;
  /** Creates the entity (pending approval) and its first user account. */
  abstract registerEntity(input: EntityRegistration): Promise<void>;
  abstract requestPasswordReset(email: string): Promise<void>;
  abstract updateProfile(userId: string, patch: Pick<User, 'name' | 'phone'>): Promise<User>;
}

export abstract class EntityRepository {
  abstract get(id: string): Promise<Entity | null>;
  /** Approved entities only: the public directory. */
  abstract listDirectory(): Promise<Entity[]>;
  /** Staff only. */
  abstract listAll(): Promise<Entity[]>;
  /** Staff only. */
  abstract setStatus(id: string, status: EntityStatus, note: string): Promise<Entity>;
}

export abstract class ProjectRepository {
  abstract get(id: string): Promise<Project | null>;
  abstract listByEntity(entityId: string): Promise<Project[]>;
  /** Staff only; drafts are excluded. */
  abstract listSubmitted(): Promise<Project[]>;
  /** Stores a file and returns the reference to keep in the project's documents. */
  abstract uploadDocument(file: File): Promise<FileRef>;
  abstract saveDraft(draft: ProjectDraft): Promise<Project>;
  abstract submit(id: string, actor: string): Promise<Project>;
  abstract deleteDraft(id: string): Promise<void>;
  /** Staff only. */
  abstract setStatus(id: string, status: ProjectStatus, note: string, actor: string): Promise<Project>;
}

export abstract class DeclarationRepository {
  abstract listByEntity(entityId: string): Promise<Declaration[]>;
  abstract create(input: DeclarationInput): Promise<Declaration>;
}

export abstract class ContentRepository {
  abstract news(): Promise<NewsItem[]>;
  abstract events(): Promise<EventItem[]>;
  abstract faqs(): Promise<Faq[]>;
  abstract fees(): Promise<Fee[]>;
  /** Staff only. An item without id is created. */
  abstract saveNews(item: Omit<NewsItem, 'id'> & { id?: string }): Promise<NewsItem>;
  abstract deleteNews(id: string): Promise<void>;
  abstract saveEvent(item: Omit<EventItem, 'id'> & { id?: string }): Promise<EventItem>;
  abstract deleteEvent(id: string): Promise<void>;
}

export abstract class NotificationRepository {
  abstract list(userId: string): Promise<AppNotification[]>;
  abstract markRead(id: string): Promise<void>;
  abstract markAllRead(userId: string): Promise<void>;
}
