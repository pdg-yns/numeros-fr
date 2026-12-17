export type Status = 'complete' | 'incomplete' | 'too-long' | 'invalid' | 'foreign' | 'empty';

export type Category =
  | 'fixed' | 'automated' | 'public-interest' | 'platform' | 'fixed-m2m' | 'mobile' | 'mobile-m2m'
  | 'freephone' | 'standard-rate' | 'premium-081' | 'premium-082' | 'premium-089' | 'premium-0895'
  | 'data-services' | 'dialup-0860' | 'dialup-0868' | 'technical' | 'fiction' | 'reserved' | 'unassigned'
  | 'emergency' | 'emergency-reserved' | 'public-interest-short' | 'eu-116' | 'line-service' | 'short-free'
  | 'short' | 'operator-assistance' | 'directory-118' | 'carrier-prefix' | 'short-unknown' | 'spam-report';

export type Group = 'mobile' | 'fixed' | 'automated' | 'free' | 'premium' | 'technical' | 'unknown';

/** M métropole, GP Guadeloupe, GF Guyane, MQ Martinique, RE La Réunion, YT Mayotte, PM Saint-Pierre-et-Miquelon, N national. */
export type TerritoryCode = 'M' | 'GP' | 'GF' | 'MQ' | 'RE' | 'YT' | 'OI' | 'PM' | 'N';

export interface Result {
  input: string;
  /** Numéro complet et attribuable à un abonné. */
  valid: boolean;
  status: Status;
  message: string | null;
  note: string | null;
  /** Chiffres au format national (« 0163001234 »). */
  number: string | null;
  /** « +33163001234 », seulement si le numéro est complet. */
  e164: string | null;
  /** « 01 63 00 12 34 ». */
  formatted: string | null;
  kind: 'long' | 'short' | null;
  expectedLength: number | null;
  category: Category | null;
  group: Group | null;
  /** Libellé en français (« Numéro mobile »). */
  label: string | null;
  detail: string | null;
  /** Tranche réservée aux appels et messages automatisés (plan, § 2.3.7). Pas une preuve d'arnaque. */
  automated: boolean;
  territory: { code: TerritoryCode; name: string } | null;
  /** Zone d'origine d'un fixe de métropole (01 à 05). */
  zone: string | null;
  price: string | null;
  /** Peut-il s'afficher comme numéro d'appelant ? */
  display: 'allowed' | 'forbidden' | 'not-for-telemarketing' | 'callback' | null;
  section: string | null;
  text: string | null;
  /** Nom du service d'un numéro court lié à la ligne (3179…). */
  service: string | null;
  /** Catégories encore possibles si le numéro est incomplet. */
  possible: Category[];
}

export interface AutomatedPrefix {
  prefix: string;
  e164: string;
  territory: TerritoryCode;
  territoryName: string;
}

export type FilterFormat = 'list' | 'e164' | 'wildcard' | 'regex' | 'asterisk' | 'csv' | 'json';

export interface FilterOptions {
  /** Par exemple ['M'] pour la métropole seule. */
  territories?: TerritoryCode[];
}

export function lookup(input: string | number): Result;
export function isAutomated(input: string | number): boolean;
export function format(input: string | number): string | null;
export function toE164(input: string | number): string | null;
export function automatedPrefixes(options?: FilterOptions): AutomatedPrefix[];
export function filters(format?: FilterFormat, options?: FilterOptions): string;
export const FILTER_FORMATS: FilterFormat[];

export const meta: {
  dataDate: string;
  sources: { name: string; url: string; licence: string; date: string }[];
  counts: Record<string, number>;
  rules: { reviewed: string; plan: string; newDecisions: string[] };
};
export const categories: Record<Category, {
  label: string; detail: string | null; group: Group; section: string | null;
  price: string | null; text: string | null; display: NonNullable<Result['display']>;
}>;
export const territories: Record<TerritoryCode, string>;
