// Norm tables and phrase tables, validated when built. Numbers are kept exactly as given.

export type NormKeyColumn = "ageGroup" | "sex" | "school";

export interface NormRow {
  /** Values of the key columns of the table, e.g. `{ ageGroup: "g3-0" }`. */
  readonly key: Readonly<Partial<Record<NormKeyColumn, string>>>;
  /** Raw score this row belongs to. */
  readonly score: number;
  /** Row values (STEN, Ws, ...), by column name. */
  readonly values: Readonly<Record<string, number>>;
}

export interface NormTable {
  readonly name: string;
  readonly keyColumns: readonly NormKeyColumn[];
  readonly rows: readonly NormRow[];
}

export interface PhraseRange {
  readonly from: number;
  readonly to: number;
  readonly phrase: string;
}

export interface PhraseTable {
  readonly name: string;
  /** Ranges sorted by `from`; both ends inclusive; no holes, no overlaps. */
  readonly ranges: readonly PhraseRange[];
}

/** A table that is not valid; `issues` name the offending rows or ranges. */
export class TableError extends Error {
  readonly issues: readonly string[];

  constructor(table: string, issues: readonly string[]) {
    super(`Table ${table}: ${issues.join("; ")}`);
    this.name = "TableError";
    this.issues = issues;
  }
}

const describeKey = (columns: readonly NormKeyColumn[], key: NormRow["key"]) =>
  columns.map((column) => `${column}=${key[column] ?? "?"}`).join(", ");

export function buildNormTable(input: NormTable): NormTable {
  const issues: string[] = [];
  if (input.keyColumns.length === 0) issues.push("no key columns");
  if (input.rows.length === 0) issues.push("no rows");
  const seen = new Set<string>();
  input.rows.forEach((row, index) => {
    const where = `row ${index + 1}`;
    if (!Number.isFinite(row.score)) issues.push(`${where}: score ${row.score} is not a finite number`);
    for (const [column, value] of Object.entries(row.values)) {
      if (!Number.isFinite(value)) issues.push(`${where}: value ${column} ${value} is not a finite number`);
    }
    const missing = input.keyColumns.filter((column) => !row.key[column]);
    if (missing.length > 0) {
      issues.push(`row with score ${row.score} lacks key ${missing.join(", ")}`);
      return;
    }
    const id = JSON.stringify([input.keyColumns.map((column) => row.key[column]), row.score]);
    if (seen.has(id)) issues.push(`duplicate key (${describeKey(input.keyColumns, row.key)}), score ${row.score}`);
    seen.add(id);
  });
  if (issues.length > 0) throw new TableError(input.name, issues);
  return input;
}

const label = (range: PhraseRange) => `${range.from}-${range.to}`;

/** Ranges are whole numbers; neighbours must touch: next.from = previous.to + 1. All problems are collected. */
export function buildPhraseTable(input: { readonly name: string; readonly ranges: readonly PhraseRange[] }): PhraseTable {
  const issues: string[] = [];
  if (input.ranges.length === 0) issues.push("no ranges");
  const valid: PhraseRange[] = [];
  for (const range of input.ranges) {
    if (!Number.isInteger(range.from) || !Number.isInteger(range.to) || range.from > range.to) {
      issues.push(`invalid range ${label(range)}`);
    } else {
      valid.push(range);
    }
  }
  const ranges = valid.sort((a, b) => a.from - b.from);
  for (let i = 1; i < ranges.length; i++) {
    const previous = ranges[i - 1];
    const next = ranges[i];
    if (next.from <= previous.to) issues.push(`overlap: ${label(previous)} and ${label(next)}`);
    else if (next.from > previous.to + 1) issues.push(`hole between ${label(previous)} and ${label(next)}`);
  }
  if (issues.length > 0) throw new TableError(input.name, issues);
  return { name: input.name, ranges };
}
