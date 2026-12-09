import { TestBed } from '@angular/core/testing';
import { I18n } from './i18n';

describe('I18n', () => {
  let i18n: I18n;

  beforeEach(() => {
    localStorage.clear();
    i18n = TestBed.inject(I18n);
  });

  it('returns the Portuguese key itself in Portuguese', () => {
    expect(i18n.t('Sair')).toBe('Sair');
  });

  it('translates to English and falls back to Portuguese for unknown keys', () => {
    i18n.lang.set('en');
    expect(i18n.t('Sair')).toBe('Sign out');
    expect(i18n.t('Texto sem tradução')).toBe('Texto sem tradução');
  });

  it('fills in parameters after translating', () => {
    i18n.lang.set('en');
    expect(i18n.t('Motivo da rejeição de {name}:', { name: 'ACME' })).toBe('Reason for rejecting ACME:');
  });

  it('picks managed content in the active language, falling back to Portuguese', () => {
    i18n.lang.set('en');
    expect(i18n.pick({ pt: 'Olá', en: 'Hello' })).toBe('Hello');
    expect(i18n.pick({ pt: 'Olá', en: '' })).toBe('Olá');
  });

  it('keeps date-only values on the same day', () => {
    expect(i18n.date('2027-03-18')).toContain('18');
  });
});
