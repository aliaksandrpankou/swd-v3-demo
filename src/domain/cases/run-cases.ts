// Runs reference cases against a tool definition: calculates each case and compares what the case expects.
// Numbers and strings are compared exactly; the report text (`expected.text`) after normalisation.

import { ageBetween, ageInMonths, formatAge, parseAgeMonths, parseCalendarDate, type Age } from "../age";
import { calculate, type CalculationResult, type CalculationTables } from "../scoring";
import type { Dictionary } from "../report";
import type { AnswerMap, ToolDefinition } from "../tool-definition";
import type { ReferenceCase } from "./case-schema";

export interface CaseDifference {
  /** Path of the expected value, e.g. `tests.1. Rysowanie` or `text`. */
  readonly field: string;
  readonly expected: unknown;
  /** `undefined` when the engine produced nothing for this key. */
  readonly received: unknown;
  /** Why the case could not be compared (Polish), when there is a reason beyond the two values. */
  readonly message?: string;
}

export type CaseOutcome =
  | { readonly id: string; readonly status: "match" }
  | { readonly id: string; readonly status: "differences"; readonly differences: readonly CaseDifference[] };

/** Produces the report text of a case; supplied by the caller because the report is built outside the scoring. */
export type ReportRenderer = (context: {
  readonly definition: ToolDefinition;
  readonly dictionary: Dictionary;
  readonly input: ReferenceCase["input"];
  readonly result: CalculationResult;
}) => string;

/** A known, accepted difference in the report text: `received` is read as `expected` in the listed cases only. */
export interface TextTolerance {
  readonly caseIds: readonly string[];
  readonly received: string;
  readonly expected: string;
}

export interface RunCasesOptions {
  readonly renderReport?: ReportRenderer;
  /** Applies to the report text (`text`) of the listed cases; any other difference still fails the case. */
  readonly textTolerances?: readonly TextTolerance[];
}

const NBSP = / /g;

/** Non-breaking spaces become spaces, runs of spaces collapse, lines are trimmed; `\n\n` breaks are kept. */
export function normalizeReportText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(NBSP, " ")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .trim();
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The answers of a case: every group of the input (`raw`, `observations`, `answers`) keyed by `caseKey` or `id`.
 * A key present in two groups is a collision: it is listed in `collisions` and the first value is kept.
 */
function answersOf(definition: ToolDefinition, input: ReferenceCase["input"]): { answers: AnswerMap; collisions: string[] } {
  const fields = [...definition.metric.fields, ...definition.form.steps.flatMap((step) => step.fields)];
  const idOf = new Map(fields.map((field) => [field.caseKey ?? field.id, field.id]));
  const answers: Record<string, unknown> = {};
  const origin = new Map<string, string>();
  const collisions: string[] = [];
  if (typeof input.sex === "string") answers.sex = input.sex;
  for (const [groupName, group] of Object.entries(input)) {
    if (!isRecord(group)) continue;
    for (const [key, value] of Object.entries(group)) {
      if (value === null || value === undefined) continue;
      const id = idOf.get(key) ?? key;
      const first = origin.get(id);
      if (first !== undefined) {
        collisions.push(`klucz „${key}” występuje w grupach „${first}” i „${groupName}”`);
        continue;
      }
      origin.set(id, groupName);
      answers[id] = value;
    }
  }
  return { answers: answers as AnswerMap, collisions };
}

type AgeResult = { readonly age: Age } | { readonly problem: string };

function ageOf(definition: ToolDefinition, input: ReferenceCase["input"]): AgeResult {
  const hasBirth = input.birthDate !== undefined;
  const hasExam = input.examDate !== undefined;
  if (hasBirth && hasExam) {
    const birth = typeof input.birthDate === "string" ? parseCalendarDate(input.birthDate) : null;
    const exam = typeof input.examDate === "string" ? parseCalendarDate(input.examDate) : null;
    if (!birth || !exam) return { problem: "nieprawidłowa data (birthDate lub examDate)" };
    const age = ageBetween(birth, exam);
    return age ? { age } : { problem: "data badania wcześniejsza niż data urodzenia" };
  }
  if (hasBirth || hasExam) return { problem: "brak jednej z dat: przykład wymaga obu, birthDate i examDate" };
  // A tool whose case has no dates does not depend on age: its first age group stands in.
  const months = parseAgeMonths(definition.ageGroups[0].from);
  if (months === null) return { problem: "nie można ustalić wieku" };
  return { age: { years: Math.floor(months / 12), months: months % 12 } };
}

/**
 * The group of an expected value (`tests`, `scales`, `areas`, `testSums`) is only a label of the case file:
 * the definition has no groups of indicators, so an indicator is found by its label in whichever group it is written.
 */
function indicatorValue(definition: ToolDefinition, result: CalculationResult, label: string): unknown {
  const indicator = definition.calculation.indicators.find((candidate) => (candidate.caseKey ?? candidate.key) === label);
  if (!indicator) return undefined;
  const key = indicator.key;
  if (result.inactive.includes(key)) return null;
  if (Object.hasOwn(result.phrases, key)) return result.phrases[key];
  if (Object.hasOwn(result.levels, key)) return result.levels[key];
  if (Object.hasOwn(result.values, key)) return result.values[key];
  return undefined;
}

function sameValue(field: string, expected: unknown, received: unknown, tolerances: readonly TextTolerance[] = []): boolean {
  if (field === "text" && typeof expected === "string" && typeof received === "string") {
    const tolerated = tolerances.reduce((text, rule) => text.replaceAll(rule.received, rule.expected), normalizeReportText(received));
    return normalizeReportText(expected) === tolerated;
  }
  return expected === received;
}

function runCase(definition: ToolDefinition, tables: CalculationTables, dictionary: Dictionary, reference: ReferenceCase, options: RunCasesOptions): CaseOutcome {
  const { id } = reference;
  const fail = (differences: CaseDifference[]): CaseOutcome => ({ id, status: "differences", differences });

  const ageResult = ageOf(definition, reference.input);
  if ("problem" in ageResult) return fail([{ field: "age", expected: reference.expected.age ?? null, received: undefined, message: ageResult.problem }]);
  const { age } = ageResult;
  const { answers, collisions } = answersOf(definition, reference.input);
  if (collisions.length > 0) return fail(collisions.map((message) => ({ field: "input", expected: "unikalne klucze", received: undefined, message })));
  const outcome = calculate(definition, tables, { age, answers });
  if (!outcome.ok) return fail([{ field: "calculation", expected: "ok", received: outcome.error.message }]);
  const { result } = outcome;

  const differences: CaseDifference[] = [];
  const check = (field: string, expected: unknown, received: unknown) => {
    const tolerances = options.textTolerances?.filter((rule) => rule.caseIds.includes(id));
    if (!sameValue(field, expected, received, tolerances)) differences.push({ field, expected, received });
  };

  for (const [key, expected] of Object.entries(reference.expected)) {
    if (key === "ageMonths") check(key, expected, ageInMonths(age));
    else if (key === "age") check(key, expected, formatAge(age));
    else if (key === "text") {
      check(key, expected, options.renderReport?.({ definition, dictionary, input: reference.input, result }));
    } else if (isRecord(expected)) {
      for (const [label, value] of Object.entries(expected)) check(`${key}.${label}`, value, indicatorValue(definition, result, label));
    } else {
      check(key, expected, indicatorValue(definition, result, key));
    }
  }
  return differences.length === 0 ? { id, status: "match" } : fail(differences);
}

/** Every case yields `match` or the list of differences (field, expected, received). */
export function runCases(
  definition: ToolDefinition,
  tables: CalculationTables,
  dictionary: Dictionary,
  cases: readonly ReferenceCase[],
  options: RunCasesOptions = {},
): CaseOutcome[] {
  return cases.map((reference) => runCase(definition, tables, dictionary, reference, options));
}
