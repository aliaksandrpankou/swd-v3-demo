// Steps `sum` and `weightedSum`: add up form fields. An inactive field and an empty optional field both
// count as the step's `emptyAs` (0 unless the step says otherwise). Weights are used exactly as written.

import { ScoringError } from "./types";

/** Numeric answers by field id; a missing key or `null` means empty. */
export type FieldValues = Readonly<Record<string, number | null | undefined>>;

export interface FieldSumInput {
  readonly values: FieldValues;
  /** Fields that are inactive in the age group. */
  readonly inactive: ReadonlySet<string>;
  /** Every field id of the definition, to tell a typo from an empty field. */
  readonly fieldIds: ReadonlySet<string>;
}

function fieldValue(id: string, emptyAs: number, input: FieldSumInput): number {
  if (!input.fieldIds.has(id)) throw new ScoringError("unknown-field", id);
  if (input.inactive.has(id)) return emptyAs;
  const value = Object.hasOwn(input.values, id) ? input.values[id] : undefined;
  if (value === null || value === undefined) return emptyAs;
  // NaN and Infinity are never a valid answer: they would turn the whole score into NaN or Infinity.
  if (!Number.isFinite(value)) throw new ScoringError("invalid-field-value", id);
  return value;
}

export function sum(step: { readonly fields: readonly string[]; readonly emptyAs: number }, input: FieldSumInput): number {
  return step.fields.reduce((total, id) => total + fieldValue(id, step.emptyAs, input), 0);
}

export function weightedSum(
  step: { readonly terms: readonly { readonly field: string; readonly weight: number }[]; readonly emptyAs: number },
  input: FieldSumInput,
): number {
  return step.terms.reduce((total, term) => total + term.weight * fieldValue(term.field, step.emptyAs, input), 0);
}
