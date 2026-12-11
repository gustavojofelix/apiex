import { Currency, ExchangeRate } from './models';

/** Converts an amount to whole US dollars at the given reference rates. */
export function toUsd(amount: number, currency: Currency, rates: ExchangeRate[]): number {
  if (currency === 'USD') return Math.round(amount);
  const rate = rates.find((r) => r.currency === currency);
  if (!rate || rate.perUsd <= 0) throw new Error(`No exchange rate for ${currency}`);
  return Math.round(amount / rate.perUsd);
}
