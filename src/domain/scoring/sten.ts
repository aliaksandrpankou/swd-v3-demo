// Steps `stenLevel` and `confidenceInterval`, and the interval output format.

import { TableError } from "./tables";
import type { IntervalResult } from "./types";
import { ScoringError } from "./types";

export interface StenBand {
  readonly from: number;
  readonly to: number;
  readonly label: string;
}

/** Used when the tool definition gives no bands. */
export const DEFAULT_STEN_BANDS: readonly StenBand[] = [
  { from: 1, to: 3, label: "niski" },
  { from: 4, to: 7, label: "średni" },
  { from: 8, to: 10, label: "wysoki" },
];

const MIN_STEN = 1;
const MAX_STEN = 10;

function assertSten(sten: number): void {
  if (!Number.isInteger(sten) || sten < MIN_STEN || sten > MAX_STEN) throw new ScoringError("sten-out-of-range", String(sten));
}

/** Level label of the band containing the STEN; STEN outside 1-10 is an error. */
export function stenLevel(sten: number, bands: readonly StenBand[] = DEFAULT_STEN_BANDS): string {
  assertSten(sten);
  const band = bands.find((candidate) => sten >= candidate.from && sten <= candidate.to);
  if (!band) throw new ScoringError("sten-level-missing", String(sten));
  return band.label;
}

export type IntervalLevel = 90 | 95;

export interface IntervalRow {
  readonly scale: string;
  readonly ageGroup: string;
  readonly widths: Readonly<Record<IntervalLevel, number>>;
}

export interface IntervalTable {
  readonly name: string;
  readonly rows: readonly IntervalRow[];
}

export function buildIntervalTable(input: IntervalTable): IntervalTable {
  const issues: string[] = [];
  const seen = new Set<string>();
  for (const row of input.rows) {
    const id = JSON.stringify([row.scale, row.ageGroup]);
    if (seen.has(id)) issues.push(`duplicate key (scale=${row.scale}, ageGroup=${row.ageGroup})`);
    seen.add(id);
    for (const level of [90, 95] as const) {
      const width = row.widths[level];
      if (!Number.isFinite(width) || width < 0) issues.push(`invalid width ${level}% for (scale=${row.scale}, ageGroup=${row.ageGroup})`);
    }
  }
  if (issues.length > 0) throw new TableError(input.name, issues);
  return input;
}

export interface IntervalOptions {
  readonly levels?: readonly IntervalLevel[];
  /** Cut the interval to 1-10. Off by default: the interval is shown as calculated. */
  readonly clampToSten?: boolean;
}

/** STEN ± width of the table row for the scale and age group, one interval per level. */
export function confidenceInterval(
  table: IntervalTable,
  key: { readonly scale: string; readonly ageGroup: string },
  sten: number,
  options: IntervalOptions = {},
): IntervalResult[] {
  assertSten(sten);
  const row = table.rows.find((candidate) => candidate.scale === key.scale && candidate.ageGroup === key.ageGroup);
  if (!row) throw new ScoringError("interval-row-missing", `${table.name} (scale=${key.scale}, ageGroup=${key.ageGroup})`);
  const clamp = (value: number) => (options.clampToSten ? Math.min(MAX_STEN, Math.max(MIN_STEN, value)) : value);
  return (options.levels ?? [90, 95]).map((level) => ({
    level,
    from: clamp(sten - row.widths[level]),
    to: clamp(sten + row.widths[level]),
  }));
}

const oneDecimal = (value: number) => value.toFixed(1).replace(".", ",");

/** Report format: one decimal digit, Polish comma, e.g. `7,3–10,7`. */
export function formatInterval(interval: Pick<IntervalResult, "from" | "to">): string {
  return `${oneDecimal(interval.from)}–${oneDecimal(interval.to)}`;
}
