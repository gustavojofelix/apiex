import { PROJECT_TYPE_LABEL } from '../../core/catalog';
import { I18n } from '../../core/i18n/i18n';
import { Currency, ProjectType } from '../../core/models';
import { FieldDef } from '../../core/project-schema';

/** Text shown for a schema field when a project is read rather than edited. */
export function fieldValue(field: FieldDef, data: Record<string, unknown>, i18n: I18n): string {
  if (field.kind === 'coords') {
    const { latitude, longitude } = data;
    return latitude == null || longitude == null ? '—' : `${latitude}, ${longitude}`;
  }
  const value = data[field.name];
  if (value == null || value === '') return '—';
  switch (field.kind) {
    case 'country':
      return i18n.country(String(value));
    case 'select':
      return i18n.t(String(value));
    case 'projectType':
      return i18n.t(PROJECT_TYPE_LABEL[value as ProjectType]);
    case 'number': {
      if (field.name !== 'investmentAmount') return i18n.number(Number(value));
      const currency = data['investmentCurrency'] as Currency;
      const amount = i18n.money(Number(value), currency);
      const usd = data['investmentUsd'] as number | null | undefined;
      return currency === 'USD' || usd == null ? amount : `${amount} (≈ ${i18n.usd(usd)})`;
    }
    default:
      return String(value);
  }
}
