import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthRepository, EntityRepository, NotificationRepository } from '../data/repositories';
import { AppNotification, Entity, User } from '../models';

/** The signed-in user, their entity and their notifications. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly auth = inject(AuthRepository);
  private readonly entities = inject(EntityRepository);
  private readonly notificationRepo = inject(NotificationRepository);

  readonly user = signal<User | null>(null);
  readonly entity = signal<Entity | null>(null);
  readonly notifications = signal<AppNotification[]>([]);

  readonly isStaff = computed(() => this.user()?.role === 'staff');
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
    const [entity, notifications] = await Promise.all([
      user?.entityId ? this.entities.get(user.entityId) : null,
      user ? this.notificationRepo.list(user.id) : [],
    ]);
    this.entity.set(entity);
    this.notifications.set(notifications);
    this.user.set(user);
  }
}
