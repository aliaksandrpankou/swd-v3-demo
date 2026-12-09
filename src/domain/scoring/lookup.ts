// Steps `normLookup` and `rangePhrase`. A missing row or phrase is a calculation error, never an empty value.

import type { NormKeyColumn, NormTable, PhraseTable } from "./tables";
import { ScoringError } from "./types";

/** Key parts of the examination: age group, sex, school. */
export type LookupKey = Readonly<Partial<Record<NormKeyColumn, string>>>;

/** Returns the exact values of the table row for the key and the raw score. */
export function normLookup(table: NormTable, key: LookupKey, score: number): Readonly<Record<string, number>> {
  const row = table.rows.find(
    (candidate) => candidate.score === score && table.keyColumns.every((column) => candidate.key[column] === key[column]),
  );
  if (!row) {
    const parts = table.keyColumns.map((column) => `${column}=${key[column] ?? "?"}`).join(", ");
    throw new ScoringError("norm-row-missing", `${table.name} (${parts}, score=${score})`);
  }
  return row.values;
}

/**
 * Returns the phrase of the range containing the value; both ends are inclusive.
 * Contract: the value is a whole number, like the range ends (`buildPhraseTable` accepts whole ends only).
 * A fractional value is an error of the test definition (its input must be a whole-number indicator), not a hole.
 */
export function rangePhrase(table: PhraseTable, value: number): string {
  if (!Number.isInteger(value)) throw new ScoringError("phrase-value-not-integer", `${table.name} (${value})`);
  const range = table.ranges.find((candidate) => value >= candidate.from && value <= candidate.to);
  if (!range) throw new ScoringError("phrase-missing", `${table.name} (${value})`);
  return range.phrase;
}
