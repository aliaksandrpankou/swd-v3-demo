// The report of a completed examination, for any tool: the calculation of the definition over the
// examination's answers, the text of the report engine (template + dictionary + results table) and
// the header table the definition describes. The screen, the PDF and the e-mail all take this
// finished report, so they cannot disagree (spec PRACOWNIA-2, item 6).

import { ageGroupFor, formatAge, parseCalendarDate, type CalendarDate } from "../age";
import { answersToMap, type Answers } from "../answers";
import { SYSTEM_TEXTS } from "../examination/system-texts";
import type { Demographics } from "../examination/demographics";
import type { MetricDetails } from "../examination/metric-form";
import { calculate, type CalculationTables } from "../scoring";
import type { FieldDefinition, ToolDefinition } from "../tool-definition";
import { formatPolishDate, type ReportField, type TextReport } from "./assemble-report";
import { buildReport } from "./build-report";
import type { Dictionary } from "./dictionary";

export interface ExaminationReportInput {
  readonly definition: ToolDefinition;
  readonly tables: CalculationTables;
  /** Null for a tool whose report needs no dictionary (a version without one cannot be published with a template that needs it). */
  readonly dictionary: Dictionary | null;
  readonly demographics: Demographics;
  readonly metric: MetricDetails;
  readonly answers: Answers;
  /** The code the examination was started with; the recommendations of a tool that chooses them per code depend on it. */
  readonly accessCode?: string;
}

/** The value a header cell shows for a metric field. */
function headerValue(field: FieldDefinition, demographics: Demographics, metric: MetricDetails): string {
  const date = (value: CalendarDate | null) => (value ? formatPolishDate(value) : "");
  const raw = field.id === "sex" ? demographics.sex : Object.hasOwn(metric, field.id) ? metric[field.id] : "";
  switch (field.kind) {
    case "date":
      if (field.id === "birthDate") return date(demographics.birthDate);
      if (field.id === "examinationDate") return date(demographics.examinationDate);
      return date(parseCalendarDate(raw));
    case "singleChoice":
      return field.options.find((option) => option.value === raw)?.label ?? "";
    default:
      return raw;
  }
}

/**
 * The report of an examination. Throws when the calculation cannot be made (an age outside the
 * groups, a table row that is missing): the examination was accepted for this definition, so that
 * is a defect of the data, not an answer the diagnostician can fix.
 */
export function buildExaminationReport(input: ExaminationReportInput): TextReport {
  const { definition, tables, demographics, metric, answers } = input;
  const age = ageGroupFor(demographics.age, definition.ageGroups);
  if (!age.ok) throw new Error(`The age is outside the age groups of ${definition.slug}.`);

  const values = { ...metric, sex: demographics.sex, ...answersToMap(answers) };
  const outcome = calculate(definition, tables, { age: demographics.age, answers: values });
  if (!outcome.ok) throw new Error(`The calculation of ${definition.slug} failed: ${outcome.error.message}`);

  const built = buildReport(definition, input.dictionary ?? {}, outcome.result, {
    sex: demographics.sex,
    answers: answersToMap(answers),
    accessCode: input.accessCode,
  });

  const metricFields = new Map(definition.metric.fields.map((field) => [field.id, field]));
  const header: ReportField[][] = (definition.report.header ?? []).map((row) =>
    row.map((cell): ReportField => {
      if (cell.field === undefined) return { label: cell.label, value: "", blank: true };
      const field = metricFields.get(cell.field);
      return { label: cell.label, value: cell.field === "age" || !field ? formatAge(demographics.age) : headerValue(field, demographics, metric) };
    }),
  );

  return { heading: SYSTEM_TEXTS.report.heading, header, paragraphs: built.paragraphs, paragraphsBeforeTable: built.paragraphsBeforeTable, resultsTable: built.resultsTable };
}

/** The file name of the PDF: `raport_<used code>.pdf` (INC-004 criterion 22). */
export function examinationReportFileName(accessCode: string): string {
  return SYSTEM_TEXTS.report.pdfFileName.replace("{code}", accessCode);
}
