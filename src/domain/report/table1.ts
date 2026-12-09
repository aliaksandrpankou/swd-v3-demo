// Table 1 (Tabela 1): ranges of a number item mapped to fixed words (PDJ: B → school class).
// Format and rules: INC-004 criterion 24, documented in docs/pdj-report-data.md.

export interface Table1Row {
  readonly word: string;
  /** Both bounds included. */
  readonly from: number;
  readonly to: number;
}

export type Table1 = readonly Table1Row[];

/** One row as typed in the admin form, in the order of the fixed words. */
export interface Table1RowInput {
  readonly from: string;
  readonly to: string;
}

export interface Table1Bounds {
  readonly min: number;
  readonly max: number;
}

export type Table1RowError =
  | "from-required"
  | "to-required"
  /** Not a whole number within the bounds. */
  | "from-invalid"
  | "to-invalid"
  | "from-after-to";

export interface Table1Range {
  readonly from: number;
  readonly to: number;
}

export type Table1Result =
  | { readonly ok: true; readonly table: Table1 }
  | {
      readonly ok: false;
      /** Per row, in the order of the words; empty for a row without errors. */
      readonly rows: readonly (readonly Table1RowError[])[];
      /** Pairs of row indexes whose ranges share at least one value. */
      readonly overlaps: readonly (readonly [number, number])[];
      /** Values no row covers, as ranges. Reported only when every row is valid on its own. */
      readonly gaps: readonly Table1Range[];
    };

function readBound(text: string, bounds: Table1Bounds): number | "required" | "invalid" {
  const trimmed = text.trim();
  if (trimmed === "") return "required";
  if (!/^\d+$/.test(trimmed)) return "invalid";
  const value = Number(trimmed);
  return Number.isSafeInteger(value) && value >= bounds.min && value <= bounds.max ? value : "invalid";
}

/**
 * Checks Table 1 as entered (INC-004 criterion 24): every row filled with whole numbers within the
 * bounds, from ≤ to, no two rows overlapping, and together covering every value of the bounds.
 */
export function validateTable1(inputs: readonly Table1RowInput[], words: readonly string[], bounds: Table1Bounds): Table1Result {
  if (inputs.length !== words.length) throw new Error(`Table 1 needs ${words.length} rows, got ${inputs.length}.`);

  const rows: Table1RowError[][] = [];
  const ranges: (Table1Range | null)[] = [];
  inputs.forEach((input) => {
    const errors: Table1RowError[] = [];
    const from = readBound(input.from, bounds);
    const to = readBound(input.to, bounds);
    if (from === "required") errors.push("from-required");
    if (from === "invalid") errors.push("from-invalid");
    if (to === "required") errors.push("to-required");
    if (to === "invalid") errors.push("to-invalid");
    if (typeof from === "number" && typeof to === "number" && from > to) errors.push("from-after-to");
    rows.push(errors);
    ranges.push(errors.length === 0 ? { from: from as number, to: to as number } : null);
  });

  const overlaps: [number, number][] = [];
  for (let i = 0; i < ranges.length; i++) {
    for (let j = i + 1; j < ranges.length; j++) {
      const a = ranges[i];
      const b = ranges[j];
      if (a && b && Math.max(a.from, b.from) <= Math.min(a.to, b.to)) overlaps.push([i, j]);
    }
  }

  const allRowsValid = ranges.every((range) => range !== null);
  const gaps = allRowsValid ? uncovered(ranges as Table1Range[], bounds) : [];

  if (!allRowsValid || overlaps.length > 0 || gaps.length > 0) return { ok: false, rows, overlaps, gaps };
  return { ok: true, table: words.map((word, i) => ({ word, ...(ranges[i] as Table1Range) })) };
}

function uncovered(ranges: readonly Table1Range[], bounds: Table1Bounds): Table1Range[] {
  const sorted = [...ranges].sort((a, b) => a.from - b.from);
  const gaps: Table1Range[] = [];
  let next = bounds.min;
  for (const range of sorted) {
    if (range.from > next) gaps.push({ from: next, to: range.from - 1 });
    next = Math.max(next, range.to + 1);
  }
  if (next <= bounds.max) gaps.push({ from: next, to: bounds.max });
  return gaps;
}

/** Whether stored Table 1 data are complete and valid for these words and bounds. */
export function isCompleteTable1(table: Table1 | null, words: readonly string[], bounds: Table1Bounds): boolean {
  if (!table || table.length !== words.length || table.some((row, i) => row.word !== words[i])) return false;
  return validateTable1(
    table.map((row) => ({ from: String(row.from), to: String(row.to) })),
    words,
    bounds,
  ).ok;
}

/** The word of the row whose range holds the value, both bounds included; undefined when none does. */
export function lookupTable1(table: Table1, value: number): string | undefined {
  return table.find((row) => value >= row.from && value <= row.to)?.word;
}
