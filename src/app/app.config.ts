import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { Session } from './core/auth/session';
import { provideData } from './core/data/provide-data';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideData(),
    // Restore the session before the first navigation, so route guards can read it.
    provideAppInitializer(() => inject(Session).restore()),
    provideRouter(
      routes,
      // Route `data` and params are bound to component inputs (used by the hub pages).
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
  ],
};
