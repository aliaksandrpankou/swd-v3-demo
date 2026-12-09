// The orchestrator: finds the age group and the active fields, evaluates every step of the definition in
// dependency order and returns the calculation result. A problem of the input, the tables or the definition
// (including a step whose input holds no value) is returned as a calculation error that names the step.

import { ageGroupFor, AGE_OUT_OF_RANGE, type Age } from "../age";
import { resolveActiveFields, type AnswerMap, type CalculationStep, type ToolDefinition } from "../tool-definition";
import { evaluateComposites, type IndicatorState } from "./composite";
import { sum, weightedSum, type FieldSumInput } from "./field-sums";
import { normLookup, rangePhrase, type LookupKey } from "./lookup";
import { confidenceInterval, stenLevel, type IntervalTable } from "./sten";
import type { NormTable, PhraseTable } from "./tables";
import type { CalculationResult, IntervalResult, ScoringErrorCode } from "./types";
import { ScoringError } from "./types";

/** The tables of a tool version, by the keys the definition declares in `calculation.tables`. */
export interface CalculationTables {
  readonly norm: Readonly<Record<string, NormTable>>;
  readonly interval: Readonly<Record<string, IntervalTable>>;
  readonly phrase: Readonly<Record<string, PhraseTable>>;
}

export interface CalculationInput {
  /** Age at the examination, from `domain/age`. */
  readonly age: Age;
  /** Answers by field id (metric and form). Only numbers are summed; `sex`/`school` choices key norm tables. */
  readonly answers: AnswerMap;
}

export type CalculationErrorCode = ScoringErrorCode | "age-out-of-range";

export interface CalculationError {
  readonly code: CalculationErrorCode;
  /** The `output` of the failing step; empty when the error belongs to no step (age out of range). */
  readonly step: string;
  /** What the step could not find, e.g. the norm table row. */
  readonly subject: string;
  readonly message: string;
}

export type CalculationOutcome =
  | { readonly ok: true; readonly result: CalculationResult }
  | { readonly ok: false; readonly error: CalculationError };

/** What an inactive field or indicator shows in the report. */
export const INACTIVE_TEXT = "–";

/** Output text of an indicator: a dash when inactive, otherwise its level, phrase or number (decimal comma). */
export function indicatorText(result: CalculationResult, key: string): string {
  if (result.inactive.includes(key)) return INACTIVE_TEXT;
  if (Object.hasOwn(result.levels, key)) return result.levels[key];
  if (Object.hasOwn(result.phrases, key)) return result.phrases[key];
  if (Object.hasOwn(result.values, key)) return String(result.values[key]).replace(".", ",");
  return INACTIVE_TEXT;
}

function inputIndicators(step: CalculationStep): string[] {
  switch (step.kind) {
    case "sum":
    case "weightedSum":
      return [];
    case "composite":
      return step.inputs.map((input) => input.indicator);
    default:
      return [step.input];
  }
}

export function calculate(definition: ToolDefinition, tables: CalculationTables, input: CalculationInput): CalculationOutcome {
  const group = ageGroupFor(input.age, definition.ageGroups);
  if (!group.ok) {
    return { ok: false, error: { code: "age-out-of-range", step: "", subject: AGE_OUT_OF_RANGE, message: AGE_OUT_OF_RANGE } };
  }
  const ageGroup = group.group.id;

  const activeFields = new Set(resolveActiveFields(definition, ageGroup).map((field) => field.id));
  const allFieldIds = new Set([
    ...definition.metric.fields.map((field) => field.id),
    ...definition.form.steps.flatMap((step) => step.fields.map((field) => field.id)),
  ]);
  const inactiveFields = [...allFieldIds].filter((id) => !activeFields.has(id));
  const numbers: Record<string, number | null> = {};
  for (const [id, value] of Object.entries(input.answers)) numbers[id] = typeof value === "number" ? value : null;
  const fieldInput: FieldSumInput = { values: numbers, inactive: new Set(inactiveFields), fieldIds: allFieldIds };

  const lookupKey: LookupKey = {
    ageGroup,
    sex: typeof input.answers.sex === "string" ? input.answers.sex : undefined,
    school: typeof input.answers.school === "string" ? input.answers.school : undefined,
  };

  const values = Object.create(null) as Record<string, number>;
  const sten: Record<string, number> = {};
  const levels: Record<string, string> = {};
  const intervals: Record<string, readonly IntervalResult[]> = {};
  const phrases: Record<string, string> = {};
  const inactive = new Set<string>();
  for (const indicator of definition.calculation.indicators) {
    if (indicator.activeWhen && !indicator.activeWhen.ageGroup.includes(ageGroup)) inactive.add(indicator.key);
  }

  const stepByOutput = new Map(definition.calculation.steps.map((step) => [step.output, step]));
  const done = new Set<string>();
  const visiting = new Set<string>();

  const tableOf = <T>(byKey: Readonly<Record<string, T>>, key: string): T => {
    if (!Object.hasOwn(byKey, key)) throw new ScoringError("table-missing", key);
    return byKey[key];
  };

  const valueOf = (indicator: string): number => {
    if (!Object.hasOwn(values, indicator)) throw new ScoringError("unknown-indicator", indicator);
    return values[indicator];
  };

  const run = (step: CalculationStep): void => {
    const dependencies = inputIndicators(step);
    if (inactive.has(step.output) || (step.kind !== "composite" && dependencies.some((key) => inactive.has(key)))) {
      inactive.add(step.output);
      return;
    }
    switch (step.kind) {
      case "sum":
        values[step.output] = sum(step, fieldInput);
        return;
      case "weightedSum":
        values[step.output] = weightedSum(step, fieldInput);
        return;
      case "composite": {
        const state: IndicatorState = evaluateComposites([step], { values, inactive });
        if (state.inactive.has(step.output)) inactive.add(step.output);
        else values[step.output] = state.values[step.output];
        return;
      }
      case "normLookup": {
        const row = normLookup(tableOf(tables.norm, step.table), Object.fromEntries(step.keyedBy.map((key) => [key, lookupKey[key]])), valueOf(step.input));
        if (!Object.hasOwn(row, step.column)) throw new ScoringError("norm-column-missing", `${step.table} (${step.column})`);
        values[step.output] = row[step.column];
        if (step.column === "sten") sten[step.output] = row[step.column];
        return;
      }
      case "stenLevel":
        levels[step.output] = stenLevel(valueOf(step.input), step.bands);
        return;
      case "confidenceInterval":
        intervals[step.output] = confidenceInterval(tableOf(tables.interval, step.table), { scale: step.scale ?? step.input, ageGroup }, valueOf(step.input), {
          levels: step.levels,
          clampToSten: step.clampToSten,
        });
        return;
      case "rangePhrase":
        phrases[step.output] = rangePhrase(tableOf(tables.phrase, step.table), valueOf(step.input));
        return;
    }
  };

  const resolve = (output: string): void => {
    if (done.has(output)) return;
    const step = stepByOutput.get(output);
    if (!step) {
      if (inactive.has(output)) return;
      throw new ScoringError("unknown-indicator", output);
    }
    if (visiting.has(output)) throw new ScoringError("cycle", output);
    visiting.add(output);
    try {
      for (const dependency of inputIndicators(step)) resolve(dependency);
      run(step);
    } catch (error) {
      throw error instanceof StepFailure ? error : new StepFailure(step.output, error);
    }
    visiting.delete(output);
    done.add(output);
  };

  try {
    for (const step of definition.calculation.steps) resolve(step.output);
  } catch (error) {
    if (error instanceof StepFailure && error.cause instanceof ScoringError) {
      const { code, subject } = error.cause;
      return { ok: false, error: { code, step: error.step, subject, message: `${error.step}: ${error.cause.message}` } };
    }
    throw error instanceof StepFailure ? error.cause : error;
  }

  return {
    ok: true,
    result: { values, sten, levels, intervals, phrases, inactive: [...inactive], inactiveFields, ageGroup },
  };
}

/** Carries the name of the failing step up through the dependency walk. */
class StepFailure extends Error {
  readonly step: string;

  constructor(step: string, cause: unknown) {
    super(`step ${step} failed`, { cause });
    this.step = step;
  }
}
