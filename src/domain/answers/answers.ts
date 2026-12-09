// The answers of an answer screen: what the diagnostician filled in, checked against the items of
// the tool definition (INC-004 criteria 13, 14 and 16). The interface only shows these results.

import type { AnswerItem, MultiChoiceItem } from "../tool-definition";

export type AnswerValue =
  | { readonly kind: "single"; readonly option: string }
  | { readonly kind: "multi"; readonly options: readonly string[] }
  | { readonly kind: "number"; readonly value: number };

/** Valid answers by item id. An optional item left empty has no entry. */
export type Answers = Readonly<Record<string, AnswerValue>>;

/** What the screen sends: a string per single-choice or number item, a list per multi-choice item. */
export type AnswerInput = Readonly<Record<string, string | readonly string[] | undefined>>;

export interface OutOfRange {
  readonly itemId: string;
  readonly min: number;
  readonly max: number;
}

/**
 * The outcome of Dalej, in the order the specification checks it:
 * - `invalid`: the input could not have come from the screen (an unknown option, both sides of an
 *   exclusive choice, a list where one value belongs). The screen never sends it;
 * - `empty`: no item has anything in it;
 * - `incomplete`: some required item is empty;
 * - `out-of-range`: a number item is not a whole number within its bounds;
 * - `ok`: the answers, ready for confirmation.
 */
export type AnswersResult =
  | { readonly status: "invalid" }
  | { readonly status: "empty" }
  | { readonly status: "incomplete"; readonly missing: readonly string[] }
  | { readonly status: "out-of-range"; readonly items: readonly OutOfRange[] }
  | { readonly status: "ok"; readonly answers: Answers };

const WHOLE_NUMBER = /^\d+$/;
const DECIMAL_NUMBER = /^\d+([.,]\d+)?$/;

/** Digits only for a whole step; a decimal point or comma is accepted when the step is not whole. */
function readNumber(text: string, step: number): number | null {
  if (Number.isInteger(step)) return WHOLE_NUMBER.test(text) && Number.isSafeInteger(Number(text)) ? Number(text) : null;
  if (!DECIMAL_NUMBER.test(text)) return null;
  const number = Number(text.replace(",", "."));
  return Number.isFinite(number) ? number : null;
}

/** Steps are counted from `min`, with a tolerance for binary rounding (0.5 steps are exact anyway). */
function isOnStep(value: number, min: number, step: number): boolean {
  const steps = (value - min) / step;
  return Math.abs(steps - Math.round(steps)) < 1e-9;
}

function isFilled(value: string | readonly string[] | undefined): boolean {
  if (value === undefined) return false;
  if (typeof value === "string") return value.trim() !== "";
  return value.length > 0;
}

/** Whether a multi-choice selection breaks the item's exclusion rule. */
function breaksExclusion(item: MultiChoiceItem, selected: readonly string[]): boolean {
  return item.exclusiveOption !== undefined && selected.includes(item.exclusiveOption) && selected.length > 1;
}

function isWellFormed(item: AnswerItem, value: string | readonly string[] | undefined): boolean {
  if (value === undefined) return true;
  switch (item.kind) {
    case "number":
      return typeof value === "string";
    case "single":
      return typeof value === "string" && (value === "" || item.options.includes(value));
    case "multi":
      return (
        Array.isArray(value) &&
        value.every((option) => item.options.includes(option)) &&
        new Set(value).size === value.length &&
        !breaksExclusion(item, value)
      );
  }
}

/** Checks the answers on Dalej (INC-004 criterion 14). Unknown keys in the input are refused. */
export function validateAnswers(items: readonly AnswerItem[], input: AnswerInput): AnswersResult {
  const known = new Set(items.map((item) => item.id));
  if (Object.keys(input).some((key) => !known.has(key))) return { status: "invalid" };
  if (!items.every((item) => isWellFormed(item, input[item.id]))) return { status: "invalid" };

  const filled = items.filter((item) => isFilled(input[item.id]));
  if (filled.length === 0) return { status: "empty" };

  const missing = items.filter((item) => item.required && !isFilled(input[item.id])).map((item) => item.id);
  if (missing.length > 0) return { status: "incomplete", missing };

  const outOfRange: OutOfRange[] = [];
  const answers: Record<string, AnswerValue> = {};
  for (const item of filled) {
    const value = input[item.id];
    if (item.kind === "number") {
      const number = readNumber((value as string).trim(), item.step ?? 1);
      if (number === null || number < item.min || number > item.max || !isOnStep(number, item.min, item.step ?? 1)) {
        outOfRange.push({ itemId: item.id, min: item.min, max: item.max });
      } else {
        answers[item.id] = { kind: "number", value: number };
      }
    } else if (item.kind === "single") {
      answers[item.id] = { kind: "single", option: value as string };
    } else {
      // In the order of the item's options, whatever order they were ticked in.
      const selected = value as readonly string[];
      answers[item.id] = { kind: "multi", options: item.options.filter((option) => selected.includes(option)) };
    }
  }
  if (outOfRange.length > 0) return { status: "out-of-range", items: outOfRange };
  return { status: "ok", answers };
}

/** The answers as the calculation and the report read them: a number, a chosen option, or a list of options. */
export function answersToMap(answers: Answers): Readonly<Record<string, number | string | readonly string[]>> {
  return Object.fromEntries(
    Object.entries(answers).map(([id, answer]) => [
      id,
      answer.kind === "number" ? answer.value : answer.kind === "single" ? answer.option : answer.options,
    ]),
  );
}

/**
 * Whether an option of a multi-choice item can be changed now (INC-004 criterion 13): with an
 * exclusive option, choosing it disables every other option, and choosing any other disables it.
 */
export function isOptionDisabled(item: MultiChoiceItem, selected: readonly string[], option: string): boolean {
  const exclusive = item.exclusiveOption;
  if (exclusive === undefined || selected.includes(option)) return false;
  if (option === exclusive) return selected.length > 0;
  return selected.includes(exclusive);
}

/** The selection after ticking or unticking an option. A disabled option leaves it unchanged. */
export function toggleOption(item: MultiChoiceItem, selected: readonly string[], option: string, checked: boolean): readonly string[] {
  if (!item.options.includes(option)) return selected;
  if (!checked) return selected.filter((o) => o !== option);
  if (selected.includes(option) || isOptionDisabled(item, selected, option)) return selected;
  return item.options.filter((o) => o === option || selected.includes(o));
}
