import { EntityStatus, ProjectStatus, ProjectType } from './models';

/**
 * Fixed lists. Values are the Portuguese labels, which double as i18n keys
 * (show them with the `t` pipe).
 */

export const PROVINCES = [
  'Cabo Delgado',
  'Gaza',
  'Inhambane',
  'Manica',
  'Maputo (Cidade)',
  'Maputo (Província)',
  'Nampula',
  'Niassa',
  'Sofala',
  'Tete',
  'Zambézia',
];

export const SECTORS = [
  'Agricultura e agro-indústria',
  'Indústria transformadora',
  'Energia',
  'Recursos minerais',
  'Turismo e hotelaria',
  'Transportes e comunicações',
  'Construção e obras públicas',
  'Pescas e aquacultura',
  'Banca e seguros',
  'Comércio e serviços',
  'Outro',
];

export const REGIMES = ['Regime geral', 'Zona Económica Especial', 'Zona Franca Industrial'];

export const LEGAL_FORMS = [
  'Sociedade por quotas (Lda)',
  'Sociedade anónima (SA)',
  'Sociedade unipessoal',
  'Sucursal de empresa estrangeira',
  'Outra',
];

export const PROJECT_STAGES = [
  'Em preparação',
  'Em implementação',
  'Em operação',
  'Suspenso',
  'Concluído',
];

export const PROJECT_TYPES: { value: ProjectType; label: string; title: string; summary: string }[] = [
  {
    value: 'export',
    label: 'Exportação',
    title: 'Exportar de Moçambique',
    summary:
      'Para empresas sediadas em Moçambique que querem colocar os seus produtos ou serviços em mercados externos, com apoio da APIEX na promoção e na ligação a compradores.',
  },
  {
    value: 'purchase',
    label: 'Compra',
    title: 'Comprar de Moçambique',
    summary:
      'Para compradores que procuram fornecedores moçambicanos. Descreva o que pretende adquirir e a APIEX encaminha o pedido para as entidades registadas no sector.',
  },
  {
    value: 'investment',
    label: 'Investimento',
    title: 'Investir em Moçambique',
    summary:
      'Para investidores nacionais e estrangeiros que pretendem implementar um projecto em Moçambique e aceder às garantias e incentivos previstos na lei de investimentos.',
  },
];

export const PROJECT_TYPE_LABEL: Record<ProjectType, string> = {
  export: 'Exportação',
  purchase: 'Compra',
  investment: 'Investimento',
};

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  draft: 'Rascunho',
  pending: 'Pendente',
  in_review: 'Em análise',
  approved: 'Aprovado',
  rejected: 'Rejeitado',
};

export const ENTITY_STATUS_LABEL: Record<EntityStatus, string> = {
  pending: 'Pendente',
  approved: 'Aprovado',
  rejected: 'Rejeitado',
};

/** Documents every project must include before it can be submitted. */
export const REQUIRED_DOCUMENTS = [
  'Documento de identificação ou passaporte de cada sócio',
  'Prova de existência legal de cada empresa sócia (estatutos, certidão de registo)',
  'Referências bancárias e prova de capacidade financeira',
  'Contas e relatório anual do último exercício',
];

export const ACCEPTED_FILE_TYPES = '.pdf,.doc,.docx';
export const MAX_FILE_BYTES = 30 * 1024 * 1024;

/** ISO 3166-1 alpha-2 codes; names come from Intl.DisplayNames in the active language. */
export const COUNTRY_CODES = (
  'MZ AO ZA ZW ZM MW TZ SZ BW NA LS MG MU KE UG RW BI CD CG ET NG GH SN CI CM EG MA TN DZ CV GW ST GQ ' +
  'PT BR ES FR IT DE NL BE LU CH AT GB IE DK SE NO FI IS PL CZ SK HU RO BG GR TR RU UA ' +
  'US CA MX AR CL CO PE UY PY BO EC VE CU DO PA CR ' +
  'CN JP KR IN PK BD LK VN TH MY SG ID PH AE SA QA KW OM BH IL JO LB TL ' +
  'AU NZ'
).split(' ');
