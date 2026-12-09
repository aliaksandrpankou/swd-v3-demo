// Declarative description of a tool version (one JSON document). Calculation step kinds are only
// declared here; the pure functions that evaluate them live in `domain/scoring` (later tasks).
// Every object is strict: unknown keys (for example `formula` or `script`) are rejected.

import { z } from "zod";

const identifier = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]*$/, "Use letters, digits, '_' or '-', starting with a letter.");
const ageText = z.string().regex(/^\d{1,2};(?:\d|1[01])$/, "Age is written as years;months with months 0-11, for example 3;0.");
const text = z.string().min(1);
const activeWhen = z.strictObject({ ageGroup: z.array(identifier).min(1) });

const baseField = {
  id: identifier,
  label: text,
  /** The label of the matching column in the client's case files, when it differs from `id`. */
  caseKey: text.optional(),
  required: z.boolean().default(false),
  /** The value goes into the report, PDF and e-mail but is never stored or logged. */
  doNotStore: z.boolean().default(false),
  activeWhen: activeWhen.optional(),
  /**
   * The field is shown only while the metric field `field` has the value `equals` (for a multiple-choice
   * field: has it among the chosen options). A field that is not shown accepts no answer and is never required.
   */
  showWhen: z.strictObject({ field: identifier, equals: text }).optional(),
};

const option = z.strictObject({
  value: text,
  label: text,
  excludesOthers: z.boolean().default(false),
  /** The dictionary key suffix of the option, when it differs from `value`. */
  textKey: text.optional(),
});

/** The words that open the sentence built from the chosen options of a multiple-choice field, by sex. */
const listIntro = z.strictObject({ male: text, female: text });

const field = z.discriminatedUnion("kind", [
  z.strictObject({
    ...baseField,
    kind: z.literal("number"),
    min: z.number(),
    max: z.number(),
    step: z.number().positive().default(1),
  }),
  z.strictObject({ ...baseField, kind: z.literal("singleChoice"), options: z.array(option).min(1), textKeyPrefix: text.optional() }),
  z.strictObject({
    ...baseField,
    kind: z.literal("multiChoice"),
    options: z.array(option).min(1),
    listIntro: listIntro.optional(),
    textKeyPrefix: text.optional(),
  }),
  z.strictObject({ ...baseField, kind: z.literal("text") }),
  z.strictObject({ ...baseField, kind: z.literal("date") }),
]);

const indicator = z.strictObject({ key: identifier, label: text, caseKey: text.optional(), activeWhen: activeWhen.optional() });

const stenBand = z.strictObject({ from: z.number().int(), to: z.number().int(), label: text });

const stepBase = { output: identifier };

const step = z.discriminatedUnion("kind", [
  z.strictObject({ ...stepBase, kind: z.literal("sum"), fields: z.array(identifier).min(1), emptyAs: z.number().default(0) }),
  z.strictObject({
    ...stepBase,
    kind: z.literal("weightedSum"),
    terms: z.array(z.strictObject({ field: identifier, weight: z.number() })).min(1),
    emptyAs: z.number().default(0),
  }),
  z.strictObject({
    ...stepBase,
    kind: z.literal("normLookup"),
    table: identifier,
    input: identifier,
    keyedBy: z.array(z.enum(["ageGroup", "sex", "school"])).min(1).default(["ageGroup"]),
    /** Which value of the norm row becomes the indicator (`sten`, `ws`, ...). */
    column: text.default("sten"),
  }),
  z.strictObject({ ...stepBase, kind: z.literal("stenLevel"), input: identifier, bands: z.array(stenBand).min(1).optional() }),
  z.strictObject({
    ...stepBase,
    kind: z.literal("confidenceInterval"),
    table: identifier,
    input: identifier,
    /** Name of the scale in the interval table, when it differs from the key of the input indicator. */
    scale: text.optional(),
    levels: z.array(z.union([z.literal(90), z.literal(95)])).min(1).default([90, 95]),
    clampToSten: z.boolean().default(false),
  }),
  z.strictObject({ ...stepBase, kind: z.literal("rangePhrase"), table: identifier, input: identifier }),
  z.strictObject({
    ...stepBase,
    kind: z.literal("composite"),
    inputs: z.array(z.strictObject({ indicator: identifier, weight: z.number().default(1) })).min(1),
    /** Inactive inputs add nothing; the indicator is inactive only when all of them are. */
    skipInactive: z.boolean().default(false),
  }),
]);

/**
 * A text of the report dictionary that the template places with `<id>`: a fixed one (`key`), or one chosen by
 * the STEN of an indicator (the key is `<keyPrefix>/<STEN>`; nothing when the indicator is inactive in the
 * examinee's age group or the cell of that STEN is empty).
 */
const reportText = z.union([
  z.strictObject({ id: identifier, key: text }),
  z.strictObject({ id: identifier, indicator: identifier, keyPrefix: text, activeWhen: activeWhen.optional() }),
]);

/**
 * Recommendations after the description. When no indicator of the results table is below `threshold`, the
 * `general` groups apply: `perGroup` items are taken from each group (`selection`: per access code, by a
 * stable order from the hash of the code, or the first `perGroup` of each group). Otherwise every
 * indicator below the threshold contributes the items of `<keyPrefix>/<STEN>`, numbered one after another.
 */
const recommendations = z.strictObject({
  selection: z.enum(["perAccessCode", "firstN"]).default("perAccessCode"),
  perGroup: z.number().int().positive().default(2),
  /** Dictionary key of the heading text. */
  heading: text,
  threshold: z.number().int().min(1).max(10).default(5),
  /** Dictionary keys of the groups; the text of a key is a list of items, one per line starting with a bullet. */
  general: z.array(text).min(1),
  byIndicator: z.array(z.strictObject({ indicator: identifier, keyPrefix: text, activeWhen: activeWhen.optional() })).min(1),
});

const table = z.strictObject({ key: identifier, kind: z.enum(["norm", "interval", "phrase"]) });

export const toolDefinitionSchema = z.strictObject({
  schemaVersion: z.literal(1),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, digits and single hyphens."),
  name: text,
  /** The full name of the tool for the top of screens and the report; `name` is used when absent. */
  fullName: z.string().trim().min(1).optional(),
  /** The name the reference cases of the tool give it in their `tool` field, when it differs from `slug`. */
  caseTool: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, digits and single hyphens.").optional(),
  /** Typical duration of an examination as display text, for example `ok. 45 min`. Absent until the client gives it. */
  duration: text.optional(),
  version: z.number().int().positive(),
  ageGroups: z.array(z.strictObject({ id: identifier, from: ageText, to: ageText })).min(1),
  metric: z.strictObject({ fields: z.array(field) }),
  form: z.strictObject({
    steps: z.array(
      z.strictObject({
        id: identifier,
        title: text,
        /** The step can be skipped as a whole (POMIŃ), after a confirmation. */
        skippable: z.boolean().default(false),
        /** What the diagnostician is told before a step is left empty (DALEJ with nothing) or skipped; defaults are the system texts. */
        emptyMessage: text.optional(),
        skipMessage: text.optional(),
        fields: z.array(field),
      }),
    ),
  }),
  calculation: z.strictObject({
    tables: z.array(table).default([]),
    indicators: z.array(indicator),
    steps: z.array(step),
  }),
  report: z.strictObject({
    template: z.string(),
    /** The template for a female examinee; `template` is used for a male one and when this is absent. */
    templateFemale: z.string().optional(),
    bySex: z.boolean().default(false),
    texts: z.array(reportText).default([]),
    recommendations: recommendations.optional(),
    /**
     * The header table above the report, row by row. `field` is a metric field id, or `age` for the
     * computed age; `blank: true` instead of a field leaves an empty line for a handwritten entry; dates are written `DD.MM.RRRR`, a choice by the label of the chosen option.
     */
    header: z
      .array(
        z
          .array(
            z
              .strictObject({ label: text, field: identifier.optional(), blank: z.boolean().optional() })
              .refine((cell) => (cell.field === undefined) === (cell.blank === true), {
                message: 'A header cell has either a "field" or "blank": true (an empty line to write on by hand), not both and not neither.',
              }),
          )
          .min(1),
      )
      .optional(),
    /**
     * One row per `indicator`: Ws (its value), STEN, level and interval (all looked up by its key). A row can
     * point a column at another indicator: `ws` (the raw score), `level`, `interval`. `stenFromValue` marks an
     * indicator that is itself a STEN (its value is shown as the STEN and no raw score of its own).
     */
    resultsTable: z.strictObject({
      rows: z.array(
        z.strictObject({
          label: text,
          indicator: identifier,
          ws: identifier.optional(),
          level: identifier.optional(),
          interval: identifier.optional(),
          stenFromValue: z.boolean().default(false),
        }),
      ),
    }),
  }),
});

export type ToolDefinition = z.infer<typeof toolDefinitionSchema>;
export type FieldDefinition = z.infer<typeof field>;
export type CalculationStep = z.infer<typeof step>;
export type StepKind = CalculationStep["kind"];
export type StenBand = z.infer<typeof stenBand>;
