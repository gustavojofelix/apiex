import { Injectable, Pipe, PipeTransform, effect, inject, signal } from '@angular/core';
import { Currency, Lang, LocalizedText } from '../models';
import { EN } from './en';

const STORAGE_KEY = 'apiex.lang';
const LOCALE: Record<Lang, string> = { pt: 'pt-MZ', en: 'en-GB' };

type Params = Record<string, string | number>;

/**
 * Runtime translation. Portuguese text is the key; `en.ts` holds the English
 * translations and anything missing falls back to the Portuguese.
 */
@Injectable({ providedIn: 'root' })
export class I18n {
  readonly lang = signal<Lang>(localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'pt');

  constructor() {
    effect(() => {
      const lang = this.lang();
      localStorage.setItem(STORAGE_KEY, lang);
      document.documentElement.lang = lang;
    });
  }

  t(key: string, params?: Params): string {
    const text = this.lang() === 'en' ? (EN[key] ?? key) : key;
    if (!params) return text;
    return text.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in params ? String(params[name]) : match,
    );
  }

  pick(text: LocalizedText | null | undefined): string {
    if (!text) return '';
    return text[this.lang()] || text.pt;
  }

  date(iso: string | null | undefined, style: 'long' | 'medium' | 'short' = 'long'): string {
    if (!iso) return '';
    // Date-only strings are parsed as UTC; show them in UTC so the day does not shift.
    const dateOnly = iso.length === 10;
    return new Intl.DateTimeFormat(LOCALE[this.lang()], {
      dateStyle: style,
      timeZone: dateOnly ? 'UTC' : undefined,
    }).format(new Date(iso));
  }

  usd(value: number | null | undefined): string {
    return this.money(value, 'USD');
  }

  money(value: number | null | undefined, currency: Currency): string {
    if (value == null) return '—';
    return new Intl.NumberFormat(LOCALE[this.lang()], {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  }

  number(value: number | null | undefined, digits = 0): string {
    if (value == null) return '—';
    return new Intl.NumberFormat(LOCALE[this.lang()], {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  }

  dateTime(iso: string | null | undefined): string {
    if (!iso) return '';
    return new Intl.DateTimeFormat(LOCALE[this.lang()], { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(iso),
    );
  }

  country(code: string | null | undefined): string {
    if (!code) return '';
    try {
      return new Intl.DisplayNames([LOCALE[this.lang()]], { type: 'region' }).of(code) ?? code;
    } catch {
      return code;
    }
  }
}

// The pipes are impure on purpose: they read the language signal, so the
// template re-renders when the language changes.

@Pipe({ name: 't', pure: false })
export class TranslatePipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(key: string | null | undefined, params?: Params): string {
    return key ? this.i18n.t(key, params) : '';
  }
}

@Pipe({ name: 'loc', pure: false })
export class LocalizedPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(text: LocalizedText | null | undefined): string {
    return this.i18n.pick(text);
  }
}

@Pipe({ name: 'localDate', pure: false })
export class LocalDatePipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(iso: string | null | undefined, style: 'long' | 'medium' | 'short' = 'long'): string {
    return this.i18n.date(iso, style);
  }
}

@Pipe({ name: 'usd', pure: false })
export class UsdPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(value: number | null | undefined): string {
    return this.i18n.usd(value);
  }
}

/** Amount in its own currency: `{{ amount | money: 'MZN' }}`. */
@Pipe({ name: 'money', pure: false })
export class MoneyPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(value: number | null | undefined, currency: Currency): string {
    return this.i18n.money(value, currency);
  }
}

@Pipe({ name: 'num', pure: false })
export class NumberPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(value: number | null | undefined, digits = 0): string {
    return this.i18n.number(value, digits);
  }
}

@Pipe({ name: 'dateTime', pure: false })
export class DateTimePipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(iso: string | null | undefined): string {
    return this.i18n.dateTime(iso);
  }
}

@Pipe({ name: 'country', pure: false })
export class CountryPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(code: string | null | undefined): string {
    return this.i18n.country(code);
  }
}

export const I18N_PIPES = [
  TranslatePipe,
  LocalizedPipe,
  LocalDatePipe,
  DateTimePipe,
  UsdPipe,
  MoneyPipe,
  NumberPipe,
  CountryPipe,
] as const;
