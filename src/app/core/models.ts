export type Lang = 'pt' | 'en';

/** Text stored in both languages for managed content (news, events, FAQs...). */
export interface LocalizedText {
  pt: string;
  en: string;
}

export type UserRole = 'investor' | 'staff';
/** Backoffice level: supervisors assign projects and see the performance audit. */
export type StaffLevel = 'technician' | 'supervisor';

export interface User {
  id: string;
  role: UserRole;
  /** Null for investors. */
  staffLevel: StaffLevel | null;
  name: string;
  email: string;
  phone: string;
  /** Entity this user acts for; null for APIEX staff. */
  entityId: string | null;
}

export interface FileRef {
  name: string;
  size: number;
  type: string;
  uploadedAt: string;
}

export type EntityKind = 'national' | 'foreign';
export type EntityStatus = 'pending' | 'approved' | 'rejected';

export interface Entity {
  id: string;
  kind: EntityKind;
  name: string;
  acronym: string;
  email: string;
  /** NUIT for national entities, international tax/registration id for foreign ones. */
  taxId: string;
  website: string;
  phone: string;
  country: string;
  province: string;
  city: string;
  address: string;
  sector: string;
  proofDocument: FileRef | null;
  status: EntityStatus;
  statusNote: string;
  createdAt: string;
}

export interface EntityRegistration {
  kind: EntityKind;
  name: string;
  acronym: string;
  email: string;
  taxId: string;
  website: string;
  phone: string;
  country: string;
  province: string;
  city: string;
  address: string;
  sector: string;
  contactName: string;
  password: string;
  proofDocument: File;
}

export type ProjectType = 'export' | 'purchase' | 'investment';
export type ProjectStatus =
  | 'draft'
  | 'pending'
  | 'in_review'
  /** Sent back to the investor, who edits the commented fields and resubmits. */
  | 'changes_requested'
  | 'approved'
  | 'rejected';

export type Currency = 'MZN' | 'USD' | 'EUR' | 'ZAR';

/** Reference rate kept by APIEX: how many units of `currency` one US dollar buys. */
export interface ExchangeRate {
  currency: Currency;
  perUsd: number;
  updatedAt: string;
}

export interface Representative {
  fullName: string;
  profession: string;
  company: string;
  country: string;
  province: string;
  city: string;
  address: string;
  number: string;
  neighbourhood: string;
  email: string;
  phone: string;
  mobile: string;
}

export interface Company {
  name: string;
  taxId: string;
  legalForm: string;
  registrationNumber: string;
  country: string;
  province: string;
  city: string;
  address: string;
  email: string;
  phone: string;
}

export interface Proponent {
  name: string;
  nationality: string;
  sharePct: number | null;
}

export interface ProjectDetails {
  title: string;
  type: ProjectType;
  sector: string;
  regime: string;
  country: string;
  province: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  landLegalStatus: string;
  areaM2: number | null;
  mainActivity: string;
  complementaryActivities: string;
  /** Export and purchase projects: what is sold or sought. */
  products: string;
  /** Export projects: destination markets. */
  markets: string;
  /** Amount as declared, in `investmentCurrency`. */
  investmentAmount: number | null;
  investmentCurrency: Currency;
  /**
   * Reference value in US dollars, set by the data layer at the rate in force
   * when the amount was saved. Totals and reports add this up.
   */
  investmentUsd: number | null;
  jobs: number | null;
  proponents: Proponent[];
}

export interface ProjectDocument {
  category: string;
  file: FileRef;
  /** Files this one replaced during corrections, oldest first. */
  previous?: FileRef[];
}

export type ProjectEventType =
  | 'submitted'
  | 'assigned'
  | 'review_started'
  | 'changes_requested'
  | 'resubmitted'
  | 'approved'
  | 'rejected';

/** Append-only audit trail of a project; the performance audit is computed from it. */
export interface ProjectEvent {
  at: string;
  type: ProjectEventType;
  /** Status of the project after this event. */
  status: ProjectStatus;
  actorId: string;
  /** Actor's name at the time, for display. */
  actor: string;
  note: string;
}

export interface Project {
  id: string;
  /** Assigned on submission; empty while a draft. */
  code: string;
  entityId: string;
  status: ProjectStatus;
  /** Technician responsible for the review; null until a supervisor assigns one. */
  assigneeId: string | null;
  /** Last wizard step reached, so a draft resumes where it stopped. */
  step: number;
  representative: Representative;
  company: Company;
  details: ProjectDetails;
  documents: ProjectDocument[];
  history: ProjectEvent[];
  createdAt: string;
  updatedAt: string;
}

/** What the wizard sends when saving; id is absent for a new draft. */
export type ProjectDraft = Pick<
  Project,
  'entityId' | 'step' | 'representative' | 'company' | 'details' | 'documents'
> & { id?: string };

export interface Declaration {
  id: string;
  entityId: string;
  projectId: string;
  year: number;
  stage: string;
  realisedAmount: number;
  realisedCurrency: Currency;
  /** Reference value in US dollars at the rate in force when declared. */
  realisedUsd: number;
  jobsCreated: number;
  notes: string;
  createdAt: string;
}

export type DeclarationInput = Omit<Declaration, 'id' | 'createdAt' | 'realisedUsd'>;

export interface NewsItem {
  id: string;
  title: LocalizedText;
  body: LocalizedText;
  date: string;
}

export interface EventItem {
  id: string;
  title: LocalizedText;
  location: LocalizedText;
  startDate: string;
  endDate: string;
}

export interface Faq {
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
}

export interface Fee {
  id: string;
  service: LocalizedText;
  amount: LocalizedText;
  note: LocalizedText;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: LocalizedText;
  body: LocalizedText;
  link: string;
  read: boolean;
  createdAt: string;
}

/** What a message or review comment points at: a form field (schema key) or a document category. */
export interface MessageAnchor {
  kind: 'field' | 'document';
  key: string;
}

/**
 * One entry in a project's conversation between the investor and APIEX.
 * A review comment is a message with an anchor; it stays open until APIEX resolves it.
 */
export interface Message {
  id: string;
  projectId: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  body: string;
  anchor: MessageAnchor | null;
  /** Anchored messages only. */
  resolved: boolean;
  /** Users who have seen it; the author is included from the start. */
  readBy: string[];
  createdAt: string;
}

/** Inbox row: one conversation per project. */
export interface Conversation {
  projectId: string;
  code: string;
  title: string;
  entityName: string;
  status: ProjectStatus;
  last: Message | null;
  unread: number;
}

export type LibraryCategory = 'law' | 'regulation' | 'guide' | 'form';

/** Reference document published by APIEX (laws, regulations, guides, forms). */
export interface LibraryDocument {
  id: string;
  category: LibraryCategory;
  title: LocalizedText;
  description: LocalizedText;
  year: number;
  file: FileRef | null;
  /** Optional link to the official source. */
  url: string;
}

/** Public, anonymous view of an approved project, for the map. */
export interface ApprovedProject {
  province: string;
  sector: string;
  type: ProjectType;
  investmentUsd: number;
  jobs: number;
  approvedAt: string;
  latitude: number | null;
  longitude: number | null;
}
