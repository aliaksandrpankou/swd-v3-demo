// The server's check of the answers of an examination against the definition it runs on (INC-004
// criteria 14 and 16, spec PRACOWNIA-2 item 10). The screen's outcomes (empty, incomplete, out of range)
// come from the items built from the definition; the definition's own field check then runs over the
// whole examination (metric and answers), so a field that is inactive for the age group, an unknown
// field, a value off its step or a missing required metric value is refused as well.

import { formatCalendarDate } from "../age";
import { answersToMap, validateAnswers as checkItems, type AnswerInput, type AnswersResult } from "../answers";
import { answerItemsOf, validateAnswers as checkFields, type ToolDefinition } from "../tool-definition";
import type { Demographics } from "./demographics";
import { ageGroupIdOf, type MetricDetails } from "./metric-form";

/** The metric of an examination as the definition's field check reads it: the details, sex and the two dates as `YYYY-MM-DD`. */
export function metricValues(demographics: Demographics, details: MetricDetails): Record<string, string> {
  return {
    ...details,
    sex: demographics.sex,
    birthDate: formatCalendarDate(demographics.birthDate),
    examinationDate: formatCalendarDate(demographics.examinationDate),
  };
}

export function checkAnswers(
  definition: ToolDefinition,
  demographics: Demographics,
  details: MetricDetails,
  input: AnswerInput,
): AnswersResult {
  const ageGroup = ageGroupIdOf(definition, demographics.age);
  const result = checkItems(answerItemsOf(definition, ageGroup), input);
  if (result.status !== "ok") return result;

  // A multiple-choice metric value is kept as one text (options joined by commas); the field check reads a list.
  const metric: Record<string, string | readonly string[]> = metricValues(demographics, details);
  for (const field of definition.metric.fields) {
    if (field.kind === "multiChoice" && typeof metric[field.id] === "string") metric[field.id] = (metric[field.id] as string).split(",");
  }
  const fields = checkFields(definition, ageGroup, { ...metric, ...answersToMap(result.answers) });
  return fields.ok ? result : { status: "invalid" };
}
