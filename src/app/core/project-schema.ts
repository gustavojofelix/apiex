import { CURRENCIES, LEGAL_FORMS, REGIMES, SECTORS } from './catalog';
import { MessageAnchor, ProjectType } from './models';

/**
 * Single description of the project form. The submission wizard, the review
 * screen and the comment anchors are all generated from it, so a field added
 * here appears in the three places with the same key.
 */

export type FieldKind =
  | 'text'
  | 'textarea'
  | 'email'
  | 'tel'
  | 'number'
  /** Options are Portuguese labels, shown translated. */
  | 'select'
  | 'country'
  /** A list for Mozambique, free text elsewhere; `countryField` names the sibling control. */
  | 'province'
  | 'projectType'
  | 'currency'
  /** Latitude and longitude, picked on the map. Stored in the controls `latitude` and `longitude`. */
  | 'coords';

export interface FieldDef {
  /** Control name inside its section. */
  name: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  options?: readonly string[];
  /** Shown only for these project types; absent means always. */
  types?: ProjectType[];
  /** Takes the full width of the form grid. */
  wide?: boolean;
  min?: number;
  max?: number;
  autocomplete?: string;
  countryField?: string;
}

export type SectionId = 'representative' | 'company' | 'details';

export interface SectionDef {
  id: SectionId;
  /** Short name, used in the stepper. */
  step: string;
  title: string;
  fields: FieldDef[];
}

export const PROJECT_SECTIONS: SectionDef[] = [
  {
    id: 'representative',
    step: 'Representante',
    title: 'Informações do representante',
    fields: [
      { name: 'fullName', label: 'Nome completo do representante', kind: 'text', required: true, autocomplete: 'name' },
      { name: 'profession', label: 'Profissão', kind: 'text' },
      { name: 'company', label: 'Empresa que representa', kind: 'text' },
      { name: 'country', label: 'País', kind: 'country', required: true },
      { name: 'province', label: 'Província ou estado', kind: 'province', countryField: 'country' },
      { name: 'city', label: 'Cidade', kind: 'text', required: true },
      { name: 'address', label: 'Endereço', kind: 'text', autocomplete: 'street-address' },
      { name: 'number', label: 'Número', kind: 'text' },
      { name: 'neighbourhood', label: 'Bairro', kind: 'text' },
      { name: 'email', label: 'E-mail', kind: 'email', required: true, autocomplete: 'email' },
      { name: 'phone', label: 'Telefone', kind: 'tel' },
      { name: 'mobile', label: 'Telemóvel', kind: 'tel', required: true, autocomplete: 'tel' },
    ],
  },
  {
    id: 'company',
    step: 'Empresa',
    title: 'Informações da empresa',
    fields: [
      { name: 'name', label: 'Nome da empresa', kind: 'text', required: true },
      { name: 'taxId', label: 'NUIT ou identificação fiscal', kind: 'text', required: true },
      { name: 'legalForm', label: 'Forma jurídica', kind: 'select', options: LEGAL_FORMS, required: true },
      { name: 'registrationNumber', label: 'Número de registo comercial', kind: 'text' },
      { name: 'country', label: 'País', kind: 'country', required: true },
      { name: 'province', label: 'Província ou estado', kind: 'province', countryField: 'country' },
      { name: 'city', label: 'Cidade', kind: 'text', required: true },
      { name: 'address', label: 'Endereço', kind: 'text', required: true },
      { name: 'email', label: 'E-mail', kind: 'email', required: true },
      { name: 'phone', label: 'Telefone', kind: 'tel', required: true },
    ],
  },
  {
    id: 'details',
    step: 'Projecto',
    title: 'Informações do projecto',
    fields: [
      { name: 'type', label: 'Tipo de projecto', kind: 'projectType', required: true },
      { name: 'title', label: 'Título do projecto', kind: 'text', required: true },
      { name: 'investmentAmount', label: 'Valor do investimento', kind: 'number', required: true, min: 1 },
      { name: 'investmentCurrency', label: 'Moeda', kind: 'currency', options: CURRENCIES, required: true },
      { name: 'sector', label: 'Sector de actividade', kind: 'select', options: SECTORS, required: true },
      { name: 'regime', label: 'Regime', kind: 'select', options: REGIMES, required: true, types: ['investment'] },
      { name: 'products', label: 'Produtos ou serviços', kind: 'text', required: true, types: ['export', 'purchase'] },
      { name: 'markets', label: 'Mercados de destino', kind: 'text', types: ['export'] },
      { name: 'country', label: 'País da localização do projecto', kind: 'country', required: true },
      { name: 'province', label: 'Província ou estado', kind: 'province', countryField: 'country', required: true },
      { name: 'city', label: 'Cidade ou distrito', kind: 'text', required: true },
      { name: 'jobs', label: 'Postos de trabalho previstos', kind: 'number', min: 0 },
      { name: 'mainActivity', label: 'Actividade principal', kind: 'text', required: true },
      { name: 'complementaryActivities', label: 'Actividades complementares', kind: 'text' },
      { name: 'areaM2', label: 'Área do terreno (m²)', kind: 'number', min: 0, types: ['investment'] },
      { name: 'landLegalStatus', label: 'Situação legal do terreno', kind: 'text', types: ['investment'] },
      { name: 'coords', label: 'Localização no mapa', kind: 'coords', wide: true, types: ['investment'] },
    ],
  },
];

/** Anchor of the proponents list, which is not a single field. */
export const PROPONENTS_KEY = 'details.proponents';

export const fieldKey = (section: SectionDef, field: FieldDef) => `${section.id}.${field.name}`;

export const appliesTo = (field: FieldDef, type: ProjectType) => !field.types || field.types.includes(type);

const FIELD_LABELS = new Map<string, string>([
  [PROPONENTS_KEY, 'Proponentes do projecto'],
  ...PROJECT_SECTIONS.flatMap((section) =>
    section.fields.map((field): [string, string] => [fieldKey(section, field), field.label]),
  ),
]);

/** Portuguese label (an i18n key) of what an anchor points at. */
export function anchorLabel(anchor: MessageAnchor): string {
  return anchor.kind === 'document' ? anchor.key : (FIELD_LABELS.get(anchor.key) ?? anchor.key);
}

/** Wizard step (index into PROJECT_SECTIONS, or the documents step) where an anchor is edited. */
export function anchorStep(anchor: MessageAnchor): number {
  if (anchor.kind === 'document') return PROJECT_SECTIONS.length;
  const index = PROJECT_SECTIONS.findIndex((section) => anchor.key.startsWith(`${section.id}.`));
  return index < 0 ? 0 : index;
}

export const sameAnchor = (a: MessageAnchor | null, b: MessageAnchor | null) =>
  a?.kind === b?.kind && a?.key === b?.key;
