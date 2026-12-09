// The generic report engine: a template from the tool definition, filled from a dictionary (the version for
// the examined person's sex) and the calculation result, plus a results table (Ws, STEN, level, interval).
// It knows nothing about a particular tool. Same placeholder, no-orphan and one-final-stop rules as INC-004.

import { formatInterval, INACTIVE_TEXT, indicatorText, type CalculationResult } from "../scoring";
import { optionKey, type ToolDefinition } from "../tool-definition";
import type { Dictionary } from "./dictionary";
import { withNonBreakingSpaces } from "./non-breaking-spaces";
import { selectRecommendations, splitItems } from "./recommendations";

export type ReportAnswer = string | readonly string[] | number;

export interface ReportContext {
  readonly sex: "male" | "female";
  /** Answers by field id: a chosen option, a list of chosen options, or a number. Missing = not answered. */
  readonly answers: Readonly<Record<string, ReportAnswer>>;
  /** The access code of the examination: it decides which recommendations are chosen (`perAccessCode`). */
  readonly accessCode?: string;
}

export interface ResultsRow {
  readonly label: string;
  readonly ws: string;
  readonly sten: string;
  readonly level: string;
  readonly interval: string;
}

export interface BuiltReport {
  readonly paragraphs: readonly string[];
  /** How many of the paragraphs come before the results table: the text of the template; the recommendations follow it. */
  readonly paragraphsBeforeTable: number;
  readonly resultsTable: readonly ResultsRow[];
}

const PLACEHOLDER = /<([A-Za-z][A-Za-z0-9_-]*)(\.)?>/g;
const CONDITIONAL = /\{\?([A-Za-z][A-Za-z0-9_-]*)\}([\s\S]*?)\{\/\1\}/g;

const MARKUP = /\{([?/])([A-Za-z][A-Za-z0-9_-]*)\}/g;

/** Rejects a conditional that is not closed, closed by another id, or nested: such markup would reach the text. */
function checkConditionals(paragraph: string): void {
  let open: string | undefined;
  for (const match of paragraph.matchAll(MARKUP)) {
    const [, kind, id] = match;
    if (kind === "?") {
      if (open !== undefined) throw new Error(`The report template nests {?${id}} inside {?${open}}; nested conditions are not supported.`);
      open = id;
    } else {
      if (open !== id) throw new Error(`The report template has {/${id}} without a matching {?${id}}.`);
      open = undefined;
    }
  }
  if (open !== undefined) throw new Error(`The report template has {?${open}} without a closing {/${open}}.`);
  if (/\{[?/]/.test(paragraph.replace(MARKUP, ""))) throw new Error("The report template has malformed condition markup.");
}

const withoutFinalStops = (text: string): string => text.trim().replace(/\.+$/, "").trimEnd();

function finishParagraph(text: string): string {
  const tidy = text.replace(/[ \t\r\n]+/g, " ").trim();
  if (tidy === "") return "";
  return /[.!?]$/.test(tidy) ? tidy : `${tidy}.`;
}

const hasAnswer = (answer: ReportAnswer | undefined): boolean =>
  answer !== undefined && (typeof answer === "string" ? answer !== "" : typeof answer === "number" || answer.length > 0);

/** Ws, STEN and numeric answers: the floating-point tail is dropped (12 significant digits), the decimal separator is a comma. */
const decimal = (value: number): string => String(Number(value.toPrecision(12))).replace(".", ",");

type ResultsRowDefinition = ToolDefinition["report"]["resultsTable"]["rows"][number];

const has = <T>(byKey: Readonly<Record<string, T>>, key: string): boolean => Object.hasOwn(byKey, key);

/** The value an indicator shows as a STEN: the STEN of its norm lookup or, for an indicator that is a STEN itself, its value. */
function stenValue(result: CalculationResult, key: string): number | undefined {
  if (result.inactive.includes(key)) return undefined;
  if (has(result.sten, key)) return result.sten[key];
  return has(result.values, key) ? result.values[key] : undefined;
}

function resultsRow(result: CalculationResult, row: ResultsRowDefinition): ResultsRow {
  const key = row.indicator;
  const dash = INACTIVE_TEXT;
  if (result.inactive.includes(key)) return { label: row.label, ws: dash, sten: dash, level: dash, interval: dash };
  const valueOf = (indicator: string) => (!result.inactive.includes(indicator) && has(result.values, indicator) ? result.values[indicator] : undefined);
  // Without `ws` the raw score is the value of the indicator itself, except for an indicator that is a STEN.
  const ws = row.ws !== undefined ? valueOf(row.ws) : row.stenFromValue ? undefined : valueOf(key);
  const sten = row.stenFromValue ? stenValue(result, key) : has(result.sten, key) ? result.sten[key] : undefined;
  const levelKey = row.level ?? key;
  const intervalKey = row.interval ?? key;
  const level = !result.inactive.includes(levelKey) && has(result.levels, levelKey) ? result.levels[levelKey] : undefined;
  const intervals = !result.inactive.includes(intervalKey) && has(result.intervals, intervalKey) ? result.intervals[intervalKey] : undefined;
  return {
    label: row.label,
    ws: ws === undefined ? dash : decimal(ws),
    sten: sten === undefined ? dash : decimal(sten),
    level: level ?? dash,
    interval: intervals?.length ? intervals.map((i) => `${i.level}%: ${formatInterval(i)}`).join("; ") : dash,
  };
}

/**
 * Placeholders: `<id>` is the dictionary text of the chosen option(s) of a field (several joined with ", "),
 * or, for an indicator, its level, phrase or number; `<id.>` adds a full stop when the value is not empty.
 * `{?id}...{/id}` is kept only when the field has an answer. Paragraphs are separated by a blank line;
 * a paragraph that comes out empty is left out.
 */
export function buildReport(
  definition: ToolDefinition,
  dictionary: Dictionary,
  result: CalculationResult,
  context: ReportContext,
): BuiltReport {
  const fields = [...definition.metric.fields, ...definition.form.steps.flatMap((step) => step.fields)];
  const choiceField = (id: string) => {
    const field = fields.find((candidate) => candidate.id === id);
    return field?.kind === "singleChoice" || field?.kind === "multiChoice" ? field : undefined;
  };

  // A declared option may have no sentence (an empty cell in the client's dictionary): it shows nothing.
  // A key of no declared option is an error.
  const text = (fieldId: string, option: string): string => {
    const choice = choiceField(fieldId)?.options.find((candidate) => candidate.value === option);
    const field = choiceField(fieldId);
    const key = field?.textKeyPrefix !== undefined ? `${field.textKeyPrefix}/${choice?.textKey ?? option}` : optionKey(fieldId, choice?.textKey ?? option);
    const texts = Object.hasOwn(dictionary, key) ? dictionary[key] : undefined;
    if (!texts && choice) return "";
    if (!texts) throw new Error(`The dictionary has no texts for ${key}.`);
    return withoutFinalStops(context.sex === "female" ? texts.female : texts.male);
  };

  const textOf = (key: string): string | undefined => {
    const texts = Object.hasOwn(dictionary, key) ? dictionary[key] : undefined;
    return texts ? (context.sex === "female" ? texts.female : texts.male) : undefined;
  };
  const activeInAge = (activeWhen: { readonly ageGroup: readonly string[] } | undefined) =>
    activeWhen === undefined || activeWhen.ageGroup.includes(result.ageGroup);
  // The indicators the texts and recommendations name are STEN indicators: the STEN of a lookup or their own value.
  const stenOf = (indicator: string): number | undefined => stenValue(result, indicator);
  // The text of a STEN cell; an empty cell of the client's dictionary shows nothing, a column that is not
  // in the dictionary at all is an error.
  const stenText = (keyPrefix: string, sten: number): string => {
    if (!Object.keys(dictionary).some((key) => key.startsWith(`${keyPrefix}/`))) throw new Error(`The dictionary has no texts for ${keyPrefix}.`);
    return textOf(`${keyPrefix}/${sten}`) ?? "";
  };
  const reportTexts = new Map((definition.report.texts ?? []).map((entry) => [entry.id, entry]));
  const resolveText = (id: string): string | undefined => {
    const entry = reportTexts.get(id);
    if (!entry) return undefined;
    if ("key" in entry) {
      const value = textOf(entry.key);
      if (value === undefined) throw new Error(`The dictionary has no texts for ${entry.key}.`);
      return withoutFinalStops(value);
    }
    const sten = stenOf(entry.indicator);
    return activeInAge(entry.activeWhen) && sten !== undefined ? withoutFinalStops(stenText(entry.keyPrefix, sten)) : "";
  };

  const answerOf = (id: string): ReportAnswer | undefined => (Object.hasOwn(context.answers, id) ? context.answers[id] : undefined);
  const indicatorKeys = new Set(definition.calculation.indicators.map((indicator) => indicator.key));
  const inactiveFields = new Set(result.inactiveFields);
  const knownIds = new Set([...fields.map((field) => field.id), ...indicatorKeys, ...reportTexts.keys()]);
  // Known ids come from the definition only (and the result of its calculation), never from the answers.
  const requireKnown = (id: string): void => {
    if (!knownIds.has(id) && !inactiveFields.has(id) && !result.inactive.includes(id)) throw new Error(`The report template refers to unknown id "${id}".`);
  };
  const resolve = (id: string): string => {
    if (inactiveFields.has(id)) return INACTIVE_TEXT;
    const fixed = resolveText(id);
    if (fixed !== undefined) return fixed;
    const answer = answerOf(id);
    if (answer === undefined || !hasAnswer(answer)) {
      return indicatorKeys.has(id) || result.inactive.includes(id) ? indicatorText(result, id) : "";
    }
    if (typeof answer === "number") return decimal(answer);
    if (typeof answer === "string") return text(id, answer);
    const field = choiceField(id);
    const exclusive = field?.options.find((option) => option.excludesOthers && answer.includes(option.value));
    if (exclusive) return text(id, exclusive.value);
    const intro = field?.kind === "multiChoice" ? field.listIntro?.[context.sex] : undefined;
    return `${intro ?? ""}${answer.map((option) => text(id, option)).join(", ")}`;
  };

  const { report } = definition;
  const recommendationParagraphs = (): string[] => {
    const config = report.recommendations;
    if (!config) return [];
    const watched = report.resultsTable.rows.map((row) => stenOf(row.indicator));
    const anyLow = watched.some((sten) => sten !== undefined && sten < config.threshold);
    // Condition 1: the general recommendations, chosen from each group.
    const generalItems = (): string[] => {
      const groups = config.general.map((key) => {
        const value = textOf(key);
        if (value === undefined) throw new Error(`The dictionary has no texts for ${key}.`);
        return splitItems(value);
      });
      return selectRecommendations(groups, { selection: config.selection, perGroup: config.perGroup, accessCode: context.accessCode }).flat();
    };
    // Condition 2: the items of every indicator below the threshold, numbered one after another.
    const lowItems = (): string[] =>
      config.byIndicator
        .flatMap((entry) => {
          const sten = stenOf(entry.indicator);
          if (!activeInAge(entry.activeWhen) || sten === undefined || sten >= config.threshold) return [];
          return splitItems(stenText(entry.keyPrefix, sten));
        })
        .map((item, index) => `${index + 1}. ${item.replace(/^•\s*/, "")}`);
    // A STEN below the threshold may come from a results row that has no entry in `byIndicator`, or the entry
    // may be inactive for the age or have an empty dictionary cell. Then there is nothing specific to show,
    // and the general recommendations take its place, so the section never disappears for a low result.
    const specific = anyLow ? lowItems() : [];
    const items = specific.length > 0 ? specific : generalItems();
    if (items.length === 0) return [];
    const heading = textOf(config.heading);
    if (heading === undefined) throw new Error(`The dictionary has no texts for ${config.heading}.`);
    return [heading.replace(/\s+/g, " ").trim(), ...items.map(finishParagraph)].map(withNonBreakingSpaces);
  };
  const template = context.sex === "female" && report.templateFemale !== undefined ? report.templateFemale : report.template;
  const paragraphs = template
    .split(/\r?\n[ \t]*\r?\n/)
    .map((paragraph) => {
      checkConditionals(paragraph);
      return finishParagraph(
        paragraph
          .replace(CONDITIONAL, (_m, id: string, body: string) => {
            requireKnown(id);
            return !inactiveFields.has(id) && hasAnswer(answerOf(id)) ? body : "";
          })
          .replace(PLACEHOLDER, (_m, id: string, stop: string | undefined) => {
            requireKnown(id);
            const value = resolve(id);
            return stop && value !== "" && value !== INACTIVE_TEXT ? `${value}.` : value;
          }),
      );
    })
    .filter((paragraph) => paragraph !== "")
    .map(withNonBreakingSpaces);

  return {
    paragraphs: [...paragraphs, ...recommendationParagraphs()],
    paragraphsBeforeTable: paragraphs.length,
    resultsTable: definition.report.resultsTable.rows.map((row) => resultsRow(result, row)),
  };
}
