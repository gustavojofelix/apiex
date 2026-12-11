import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import {
  MockAuthRepository,
  MockContentRepository,
  MockDeclarationRepository,
  MockEntityRepository,
  MockMessageRepository,
  MockNotificationRepository,
  MockProjectRepository,
} from './mock/mock-repositories';
import {
  AuthRepository,
  ContentRepository,
  DeclarationRepository,
  EntityRepository,
  MessageRepository,
  NotificationRepository,
  ProjectRepository,
} from './repositories';

/**
 * Binds each data contract to its implementation. Phase 2 replaces the
 * `useClass` values with the Supabase repositories; nothing else changes.
 */
export function provideData(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: AuthRepository, useClass: MockAuthRepository },
    { provide: EntityRepository, useClass: MockEntityRepository },
    { provide: ProjectRepository, useClass: MockProjectRepository },
    { provide: DeclarationRepository, useClass: MockDeclarationRepository },
    { provide: ContentRepository, useClass: MockContentRepository },
    { provide: MessageRepository, useClass: MockMessageRepository },
    { provide: NotificationRepository, useClass: MockNotificationRepository },
  ]);
}

/** True while the app runs on demo data; controls the demo hints in the UI. */
export const DEMO_MODE = true;
