import { Injectable, computed, inject, signal } from '@angular/core';
import {
  AuthRepository,
  EntityRepository,
  MessageRepository,
  NotificationRepository,
} from '../data/repositories';
import { AppNotification, Entity, User } from '../models';

/** The signed-in user, their entity and their notifications. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly auth = inject(AuthRepository);
  private readonly entities = inject(EntityRepository);
  private readonly notificationRepo = inject(NotificationRepository);
  private readonly messages = inject(MessageRepository);

  readonly user = signal<User | null>(null);
  readonly entity = signal<Entity | null>(null);
  readonly notifications = signal<AppNotification[]>([]);
  /** Messages and review comments the user has not opened yet. */
  readonly unreadMessages = signal(0);

  readonly isStaff = computed(() => this.user()?.role === 'staff');
  readonly isSupervisor = computed(() => this.user()?.staffLevel === 'supervisor');
  readonly unread = computed(() => this.notifications().filter((n) => !n.read).length);
  /** Projects can only be submitted once APIEX has approved the entity. */
  readonly canSubmit = computed(() => this.entity()?.status === 'approved');
  readonly homeUrl = computed(() => (this.isStaff() ? '/admin' : '/painel'));

  /** Called once at start-up, before the first navigation. */
  async restore(): Promise<void> {
    await this.load(await this.auth.restore());
  }

  async signIn(emailOrTaxId: string, password: string): Promise<void> {
    await this.load(await this.auth.signIn(emailOrTaxId, password));
  }

  async signOut(): Promise<void> {
    await this.auth.signOut();
    await this.load(null);
  }

  async updateProfile(patch: Pick<User, 'name' | 'phone'>): Promise<void> {
    const user = this.user();
    if (user) this.user.set(await this.auth.updateProfile(user.id, patch));
  }

  /** Re-reads entity status and notifications, which staff decisions can change. */
  async refresh(): Promise<void> {
    await this.load(this.user());
  }

  async refreshUnreadMessages(): Promise<void> {
    const user = this.user();
    this.unreadMessages.set(user ? await this.messages.unreadCount(user) : 0);
  }

  async markRead(id: string): Promise<void> {
    await this.notificationRepo.markRead(id);
    this.notifications.update((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }

  async markAllRead(): Promise<void> {
    const user = this.user();
    if (!user) return;
    await this.notificationRepo.markAllRead(user.id);
    this.notifications.update((list) => list.map((n) => ({ ...n, read: true })));
  }

  private async load(user: User | null): Promise<void> {
    const [entity, notifications, unreadMessages] = await Promise.all([
      user?.entityId ? this.entities.get(user.entityId) : null,
      user ? this.notificationRepo.list(user.id) : [],
      user ? this.messages.unreadCount(user) : 0,
    ]);
    this.entity.set(entity);
    this.notifications.set(notifications);
    this.unreadMessages.set(unreadMessages);
    this.user.set(user);
  }
}
