import type { Result as BaseResult, TerritoryCode } from './index.js';

export * from './index.js';

export interface Operator {
  /** Code opérateur de l'Arcep (« FREE », « ORAN »…). */
  code: string;
  name: string | null;
}

export interface Result extends BaseResult {
  /** Bloc attribué par l'Arcep. L'opérateur du bloc n'est pas forcément l'opérateur actuel (portabilité). */
  block: { prefix: string; size: number; operator: Operator; date: string; territory: TerritoryCode } | null;
  /** Bloc gelé par l'Arcep (pas encore attribuable). */
  frozen: { prefix: string; type: string; opens: string } | null;
}

export function lookup(input: string | number): Result;
export const operators: Operator[];
