// The items (pozycje) of an answer screen: what the diagnostician fills in after the code.
// Options are identified by their value, which is also what the screen shows.
// The items of a tool come from its definition (`answerItemsOf`).

import { resolveActiveFields } from "./fields";
import type { FieldDefinition, ToolDefinition } from "./schema";

/** One choice of several options; choosing another option replaces the previous one. */
export interface SingleChoiceItem {
  readonly kind: "single";
  readonly id: string;
  readonly options: readonly string[];
  readonly required: boolean;
  /** What the screen shows instead of the id, and instead of the option values; set for the steps of a definition. */
  readonly label?: string;
  readonly optionLabels?: Readonly<Record<string, string>>;
}

/**
 * Any number of options. With `exclusiveOption`, that option excludes every other option and back:
 * while it is chosen the others are disabled, while any other is chosen it is disabled.
 */
export interface MultiChoiceItem {
  readonly kind: "multi";
  readonly id: string;
  readonly options: readonly string[];
  readonly required: boolean;
  readonly exclusiveOption?: string;
  readonly label?: string;
  readonly optionLabels?: Readonly<Record<string, string>>;
}

/**
 * A number typed in: digits only, no sign, within `min`–`max` (both included), on the `step` counted
 * from `min`. Without a step only whole numbers are accepted.
 */
export interface WholeNumberItem {
  readonly kind: "number";
  readonly id: string;
  readonly min: number;
  readonly max: number;
  /** Distance between accepted values; 1 when absent. */
  readonly step?: number;
  readonly required: boolean;
  readonly label?: string;
}

export type AnswerItem = SingleChoiceItem | MultiChoiceItem | WholeNumberItem;
export type ChoiceItem = SingleChoiceItem | MultiChoiceItem;

export function isChoiceItem(item: AnswerItem): item is ChoiceItem {
  return item.kind !== "number";
}

/** The key of an option in the report dictionary: the item and the option, for example `D6/7`. */
export function optionKey(itemId: string, option: string): string {
  return `${itemId}${option}`;
}

/** Every dictionary key of the items, in the order of the answer screen. */
export function dictionaryKeys(items: readonly AnswerItem[]): string[] {
  return items.filter(isChoiceItem).flatMap((item) => item.options.map((option) => optionKey(item.id, option)));
}

/** The full name of the tool for the top of screens and the report; does not depend on the form steps. */
export function toolFullName(definition: ToolDefinition): string {
  return definition.fullName ?? definition.name;
}

/** The words a screen shows for an item when they differ from its id and option values (steps of a definition). */
function labelled<T extends AnswerItem>(item: T, field: FieldDefinition): T {
  const optionLabels = "options" in field ? Object.fromEntries(field.options.map((o) => [o.value, o.label])) : undefined;
  return { ...item, label: field.label, ...(optionLabels ? { optionLabels } : {}) };
}

function itemOf(field: FieldDefinition, withLabels = false): AnswerItem | null {
  const item = bareItemOf(field);
  return item && withLabels ? labelled(item, field) : item;
}

function bareItemOf(field: FieldDefinition): AnswerItem | null {
  switch (field.kind) {
    case "number":
      return { kind: "number", id: field.id, min: field.min, max: field.max, step: field.step, required: field.required };
    case "singleChoice":
      return { kind: "single", id: field.id, options: field.options.map((o) => o.value), required: field.required };
    case "multiChoice": {
      const exclusive = field.options.find((o) => o.excludesOthers);
      return {
        kind: "multi",
        id: field.id,
        options: field.options.map((o) => o.value),
        required: field.required,
        ...(exclusive ? { exclusiveOption: exclusive.value } : {}),
      };
    }
    default:
      return null;
  }
}

/**
 * The items of the answer screen for an age group, in the order of the definition's form steps:
 * numbers and choices of the fields that are active in the group. Text and date fields belong to
 * the metric form, not to this screen.
 */
export function answerItemsOf(definition: ToolDefinition, ageGroup: string): AnswerItem[] {
  const active = new Set(resolveActiveFields(definition, ageGroup).map((field) => field.id));
  return definition.form.steps
    .flatMap((step) => step.fields)
    .filter((field) => active.has(field.id))
    .flatMap((field) => itemOf(field) ?? []);
}

/** One screen of the answers: a form step with its items for an age group. */
export interface AnswerStep {
  readonly id: string;
  readonly title: string;
  /** The step can be skipped as a whole (POMIŃ); otherwise only filled in. */
  readonly skippable: boolean;
  readonly items: readonly AnswerItem[];
  /** The tool's own words for DALEJ with nothing filled in, and for POMIŃ; absent: the system texts. */
  readonly emptyMessage?: string;
  readonly skipMessage?: string;
}

/**
 * The answer screens for an age group: the form steps of the definition in order, each with the items
 * of its active fields. A step left without any active item is not a screen.
 */
export function answerStepsOf(definition: ToolDefinition, ageGroup: string): AnswerStep[] {
  const active = new Set(resolveActiveFields(definition, ageGroup).map((field) => field.id));
  return definition.form.steps
    .map((step) => ({
      id: step.id,
      title: step.title,
      skippable: step.skippable,
      ...(step.emptyMessage ? { emptyMessage: step.emptyMessage } : {}),
      ...(step.skipMessage ? { skipMessage: step.skipMessage } : {}),
      items: step.fields.filter((field) => active.has(field.id)).flatMap((field) => itemOf(field, true) ?? []),
    }))
    .filter((step) => step.items.length > 0);
}
