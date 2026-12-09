// Result of evaluating a tool definition for one examination. Numbers are never rounded here:
// rounding and decimal commas belong to the report.

export interface IntervalResult {
  readonly level: 90 | 95;
  readonly from: number;
  readonly to: number;
}

export interface CalculationResult {
  /** Value of every active indicator (raw sums, Ws, STEN, ...), by indicator key. */
  readonly values: Readonly<Record<string, number>>;
  /** STEN by indicator key. */
  readonly sten: Readonly<Record<string, number>>;
  /** Level label by indicator key. */
  readonly levels: Readonly<Record<string, string>>;
  /** Confidence intervals by indicator key. */
  readonly intervals: Readonly<Record<string, readonly IntervalResult[]>>;
  /** Phrase by indicator key. */
  readonly phrases: Readonly<Record<string, string>>;
  /** Keys of indicators that are inactive (shown as a dash); they have no value. */
  readonly inactive: readonly string[];
  /** Ids of the form fields that are inactive in the age group (shown as a dash). */
  readonly inactiveFields: readonly string[];
  /** Id of the age group the examination fell into. */
  readonly ageGroup: string;
}

export type ScoringErrorCode = "table-missing" | "norm-column-missing" | "unknown-field" | "unknown-indicator" | "cycle" | "duplicate-output" | "invalid-field-value" |"norm-row-missing" | "phrase-missing" | "phrase-value-not-integer" | "sten-out-of-range" | "sten-level-missing" | "interval-row-missing";

/** A definition error found while calculating; it is never silently turned into 0. */
export class ScoringError extends Error {
  readonly code: ScoringErrorCode;
  /** The field or indicator the error is about. */
  readonly subject: string;

  constructor(code: ScoringErrorCode, subject: string) {
    super(`${code}: ${subject}`);
    this.name = "ScoringError";
    this.code = code;
    this.subject = subject;
  }
}
