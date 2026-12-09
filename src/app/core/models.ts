export type Lang = 'pt' | 'en';

/** Text stored in both languages for managed content (news, events, FAQs...). */
export interface LocalizedText {
  pt: string;
  en: string;
}

export type UserRole = 'investor' | 'staff';

export interface User {
  id: string;
  role: UserRole;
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
export type ProjectStatus = 'draft' | 'pending' | 'in_review' | 'approved' | 'rejected';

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
  investmentUsd: number | null;
  jobs: number | null;
  proponents: Proponent[];
}

export interface ProjectDocument {
  category: string;
  file: FileRef;
}

export interface ProjectEvent {
  at: string;
  status: ProjectStatus;
  actor: string;
  note: string;
}

export interface Project {
  id: string;
  /** Assigned on submission; empty while a draft. */
  code: string;
  entityId: string;
  status: ProjectStatus;
  /** Last wizard step reached (0-3), so a draft resumes where it stopped. */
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
  realisedUsd: number;
  jobsCreated: number;
  notes: string;
  createdAt: string;
}

export type DeclarationInput = Omit<Declaration, 'id' | 'createdAt'>;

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
