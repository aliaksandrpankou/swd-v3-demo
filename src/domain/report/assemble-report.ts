// The text report (raport) of a tool scored by a dictionary: paragraphs from a template, filled
// with the dictionary texts of the chosen options and one Table 1 lookup (INC-004 criteria 17-20).

import type { CalendarDate } from "../age";
import { formatAge, type Age } from "../age";
import type { Answers } from "../answers";
import { optionKey, type AnswerItem, type PdjDefinition, type PdjSex, type ReportTemplate } from "../tool-definition";
import type { ResultsRow } from "./build-report";
import type { Dictionary } from "./dictionary";
import { withNonBreakingSpaces } from "./non-breaking-spaces";
import { lookupTable1, type Table1 } from "./table1";

export interface DescriptionInput {
  readonly template: ReportTemplate;
  readonly items: readonly AnswerItem[];
  /** The number item whose value is looked up in Table 1 (PDJ: B). */
  readonly lookupItemId: string;
  readonly table1: Table1;
  readonly dictionary: Dictionary;
  readonly sex: PdjSex;
  readonly answers: Answers;
}

const PLACEHOLDER = /<([A-Z])(\.)?>/g;

/** A text inside a sentence: its own final full stops are dropped, the template places them. */
function withoutFinalStops(text: string): string {
  return text.trim().replace(/\.+$/, "").trimEnd();
}

/** Spaces collapsed (non-breaking spaces of the dictionary kept), one final full stop. */
function finishParagraph(text: string): string {
  const tidy = text.replace(/[ \t\r\n]+/g, " ").trim();
  if (tidy === "") return "";
  return /[.!?]$/.test(tidy) ? tidy : `${tidy}.`;
}

/**
 * The description paragraphs. Placeholders in the template:
 * - `<X>`: for a single-choice item, the dictionary text of the chosen option in the version for
 *   the examined person's sex; empty when an optional item was left empty. For the lookup item, the
 *   Table 1 word for its value. For a multi-choice item, its sentence: the exclusive option's text
 *   when that option is chosen, otherwise the list's intro and the chosen texts joined with ", ";
 *   empty when nothing is chosen.
 * - `<X.>`: the same, followed by a full stop when it is not empty (a sentence of its own).
 * Texts lose their own final full stops; every paragraph ends with exactly one. A paragraph that
 * comes out empty is left out ([PROPOSAL]: J with nothing chosen). The no-orphan rule is applied last.
 */
export function assembleDescription(input: DescriptionInput): string[] {
  const { template, items, lookupItemId, table1, dictionary, sex, answers } = input;

  const text = (itemId: string, option: string): string => {
    const texts = dictionary[optionKey(itemId, option)];
    if (!texts) throw new Error(`The dictionary has no texts for ${optionKey(itemId, option)}.`);
    return withoutFinalStops(sex === "female" ? texts.female : texts.male);
  };

  const resolve = (itemId: string): string => {
    const item = items.find((candidate) => candidate.id === itemId);
    if (!item) throw new Error(`The report template names an unknown item ${itemId}.`);
    const answer = answers[itemId];
    if (answer === undefined) return "";

    if (answer.kind === "number") {
      if (itemId !== lookupItemId) throw new Error(`The report template cannot show the number item ${itemId}.`);
      const word = lookupTable1(table1, answer.value);
      if (word === undefined) throw new Error(`Table 1 has no row for ${answer.value}.`);
      return word;
    }
    if (answer.kind === "single") return text(itemId, answer.option);

    if (answer.options.length === 0) return "";
    const exclusive = item.kind === "multi" ? item.exclusiveOption : undefined;
    if (exclusive !== undefined && answer.options.includes(exclusive)) return text(itemId, exclusive);
    const list = template.lists[itemId];
    if (!list) throw new Error(`The report template has no list intro for ${itemId}.`);
    return `${list.intro}${answer.options.map((option) => text(itemId, option)).join(", ")}`;
  };

  return template.paragraphs
    .map((paragraph) =>
      finishParagraph(
        paragraph.replace(PLACEHOLDER, (_match, itemId: string, stop: string | undefined) => {
          const value = resolve(itemId);
          return stop && value !== "" ? `${value}.` : value;
        }),
      ),
    )
    .filter((paragraph) => paragraph !== "")
    .map(withNonBreakingSpaces);
}

/** `DD.MM.RRRR`. */
export function formatPolishDate(date: CalendarDate): string {
  const pad = (n: number, width: number) => String(n).padStart(width, "0");
  return `${pad(date.day, 2)}.${pad(date.month, 2)}.${pad(date.year, 4)}`;
}

export interface ReportField {
  readonly label: string;
  readonly value: string;
  /** An empty line to write on by hand on the printout; `value` is empty. */
  readonly blank?: boolean;
}

/** The report as shown on screen, in the PDF and in nothing else: it is never stored. */
export interface TextReport {
  readonly heading: string;
  /** The header table, row by row: Imię | Diagnosta, Wiek, Data urodzenia | Data badania. */
  readonly header: readonly (readonly ReportField[])[];
  readonly paragraphs: readonly string[];
  /** The results table of the engine's report (Ws, STEN, level, interval); empty or absent when the tool has none. */
  readonly resultsTable?: readonly ResultsRow[];
  /** How many paragraphs come before the results table (the recommendations follow it); all of them when absent. */
  readonly paragraphsBeforeTable?: number;
}

/** The paragraphs before the results table and those after it; the table is not placed at all when it is empty. */
export function splitAtResultsTable(report: TextReport): { before: readonly string[]; after: readonly string[]; table: readonly ResultsRow[] } {
  const at = Math.min(report.paragraphsBeforeTable ?? report.paragraphs.length, report.paragraphs.length);
  return { before: report.paragraphs.slice(0, at), after: report.paragraphs.slice(at), table: report.resultsTable ?? [] };
}

export interface PdjReportPerson {
  readonly firstName: string;
  readonly examiner: string;
  readonly sex: PdjSex;
  readonly birthDate: CalendarDate;
  readonly examinationDate: CalendarDate;
  readonly age: Age;
}

export interface PdjReportData {
  readonly table1: Table1;
  readonly dictionary: Dictionary;
}

/** The PDJ report: the heading, the header table and the description in the person's version. */
export function assemblePdjReport(definition: PdjDefinition, person: PdjReportPerson, answers: Answers, data: PdjReportData): TextReport {
  const { report } = definition;
  const labels = report.headerLabels;
  return {
    heading: report.heading,
    header: [
      [
        { label: labels.firstName, value: person.firstName },
        { label: labels.examiner, value: person.examiner },
      ],
      [{ label: labels.age, value: formatAge(person.age) }],
      [
        { label: labels.birthDate, value: formatPolishDate(person.birthDate) },
        { label: labels.examinationDate, value: formatPolishDate(person.examinationDate) },
      ],
    ],
    paragraphs: assembleDescription({
      template: report.templates[person.sex],
      items: definition.answers.items,
      lookupItemId: report.table1.itemId,
      table1: data.table1,
      dictionary: data.dictionary,
      sex: person.sex,
      answers,
    }),
  };
}

/** The file name of the PDF: `raport_<used code>.pdf` (INC-004 criterion 22). */
export function reportFileName(definition: PdjDefinition, accessCode: string): string {
  return definition.report.pdfFileName.replace("{code}", accessCode);
}
