import { Injectable } from '@angular/core';
import {
  AppNotification,
  Declaration,
  Entity,
  EventItem,
  ExchangeRate,
  Faq,
  Fee,
  LibraryDocument,
  Message,
  NewsItem,
  Project,
  User,
} from '../../models';

export interface MockUser extends User {
  /** Plain text: demo data only. Real credentials live in Supabase Auth. */
  password: string;
}

export interface MockData {
  users: MockUser[];
  entities: Entity[];
  projects: Project[];
  declarations: Declaration[];
  messages: Message[];
  news: NewsItem[];
  events: EventItem[];
  faqs: Faq[];
  fees: Fee[];
  library: LibraryDocument[];
  rates: ExchangeRate[];
  notifications: AppNotification[];
}

/** The suffix changes with the shape of the data, so a browser holding an older copy starts afresh. */
const STORAGE_KEY = 'apiex.mock.db.v2';
const OLD_STORAGE_KEYS = ['apiex.mock.db'];
const SEED_URL = 'mock/db.json';
/** Artificial delay so loading states are visible, as they will be with a real backend. */
const LATENCY_MS = 180;

const delay = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));

/** In-browser stand-in for the database: seeded from JSON, persisted to localStorage. */
@Injectable({ providedIn: 'root' })
export class MockDb {
  private data: Promise<MockData> | null = null;

  /** Returns a copy of the data, so callers cannot mutate the store by accident. */
  async read(): Promise<MockData> {
    await delay();
    return structuredClone(await this.load());
  }

  /** Applies a change and persists it. Returns whatever the change returns. */
  async write<T>(change: (data: MockData) => T): Promise<T> {
    await delay();
    const data = await this.load();
    const result = change(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return structuredClone(result);
  }

  reset(): void {
    localStorage.removeItem(STORAGE_KEY);
    this.data = null;
  }

  private load(): Promise<MockData> {
    this.data ??= this.fromStorage() ?? this.fromSeed();
    return this.data;
  }

  private fromStorage(): Promise<MockData> | null {
    for (const key of OLD_STORAGE_KEYS) localStorage.removeItem(key);
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    try {
      return Promise.resolve(JSON.parse(stored) as MockData);
    } catch {
      return null;
    }
  }

  private async fromSeed(): Promise<MockData> {
    const response = await fetch(SEED_URL);
    if (!response.ok) throw new Error(`Could not load ${SEED_URL}: ${response.status}`);
    return (await response.json()) as MockData;
  }
}

export function newId(): string {
  return crypto.randomUUID();
}
