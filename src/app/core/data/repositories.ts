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
  Message,
  MessageAnchor,
  NewsItem,
  Project,
  ProjectDraft,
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
  /** Staff only: the backoffice team, for assignment and the performance audit. */
  abstract listStaff(): Promise<User[]>;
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
  /** Approved projects without identifying data: feeds the map. */
  abstract listApproved(): Promise<ApprovedProject[]>;
  /** Stores a file and returns the reference to keep in the project's documents. */
  abstract uploadDocument(file: File): Promise<FileRef>;
  /** Saves a draft, or the corrections to a project sent back with `changes_requested`. */
  abstract saveDraft(draft: ProjectDraft): Promise<Project>;
  /** First submission of a draft, or resubmission after corrections. */
  abstract submit(id: string, actor: User): Promise<Project>;
  abstract deleteDraft(id: string): Promise<void>;
  /** Supervisor only. */
  abstract assign(id: string, assigneeId: string, actor: User): Promise<Project>;
  /** Staff only: the assigned technician or a supervisor moves the review forward. */
  abstract review(id: string, decision: ReviewDecision, note: string, actor: User): Promise<Project>;
}

export type ReviewDecision = 'in_review' | 'changes_requested' | 'approved' | 'rejected';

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
  abstract library(): Promise<LibraryDocument[]>;
  abstract saveLibraryDocument(item: Omit<LibraryDocument, 'id'> & { id?: string }): Promise<LibraryDocument>;
  abstract deleteLibraryDocument(id: string): Promise<void>;
  /** Reference exchange rates used to convert declared amounts to US dollars. */
  abstract rates(): Promise<ExchangeRate[]>;
  /** Supervisor only. */
  abstract saveRate(currency: Currency, perUsd: number): Promise<ExchangeRate>;
}

/** Conversations between an investor and APIEX, one per project, including review comments. */
export abstract class MessageRepository {
  /** Conversations the user takes part in, most recent first. */
  abstract conversations(user: User): Promise<Conversation[]>;
  abstract unreadCount(user: User): Promise<number>;
  abstract listByProject(projectId: string): Promise<Message[]>;
  abstract send(projectId: string, author: User, body: string, anchor: MessageAnchor | null): Promise<Message>;
  abstract markRead(projectId: string, userId: string): Promise<void>;
  /** Staff only: closes (or reopens) the comment thread on a field or document. */
  abstract setResolved(projectId: string, anchor: MessageAnchor, resolved: boolean): Promise<void>;
}

export abstract class NotificationRepository {
  abstract list(userId: string): Promise<AppNotification[]>;
  abstract markRead(id: string): Promise<void>;
  abstract markAllRead(userId: string): Promise<void>;
}
