import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Session } from './session';

// The session is restored by an app initializer, so guards can read it synchronously.

/** Public pages: a signed-in user is sent to their home instead. */
export const guestGuard: CanActivateFn = () => {
  const session = inject(Session);
  return session.user() ? inject(Router).parseUrl(session.homeUrl()) : true;
};

/** Pages any signed-in user may open (profile, notifications). */
export const authGuard: CanActivateFn = () =>
  inject(Session).user() ? true : inject(Router).parseUrl('/entrar');

/** Investor portal. */
export const investorGuard: CanActivateFn = () => {
  const session = inject(Session);
  const router = inject(Router);
  if (!session.user()) return router.parseUrl('/entrar');
  return session.isStaff() ? router.parseUrl('/admin') : true;
};

/** APIEX backoffice. */
export const staffGuard: CanActivateFn = () => {
  const session = inject(Session);
  const router = inject(Router);
  if (!session.user()) return router.parseUrl('/entrar');
  return session.isStaff() ? true : router.parseUrl('/painel');
};

/** Backoffice pages reserved to supervisors (performance audit). */
export const supervisorGuard: CanActivateFn = () => {
  const session = inject(Session);
  return session.isSupervisor() ? true : inject(Router).parseUrl(session.homeUrl());
};
