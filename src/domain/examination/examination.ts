// The examination (badanie) as a state machine: demographic form → code accepted → answers
// confirmed (completed). The demographic form lives only in the page until the code is accepted,
// so the first stored state is the accepted one. There is no way back from any state.

import type { Answers } from "../answers";
import type { Demographics } from "./demographics";
import type { MetricDetails } from "./metric-form";

export type ExaminationId = string;

export interface CodeAcceptedExamination {
  readonly id: ExaminationId;
  readonly state: "code-accepted";
  readonly toolSlug: string;
  readonly demographics: Demographics;
  /**
   * The metric values of the tool's definition besides sex and the dates (INC-004 criterion 5).
   * Fields marked `doNotStore` (PDJ: the first name and the examiner) serve the report header only:
   * kept here, in the examination's memory, never logged or exported (`exportableMetricData`).
   */
  readonly metric?: MetricDetails;
  /** The number of the published version of the tool's definition the examination runs on. */
  readonly toolVersion?: number;
  /** The code as stored (normalised), shown back to the diagnostician. */
  readonly accessCode: string;
  readonly codeAcceptedAt: Date;
}

/** The answers were confirmed; there is no way back to the answer screen (INC-004 criterion 15). */
export interface CompletedExamination extends Omit<CodeAcceptedExamination, "state"> {
  readonly state: "completed";
  readonly answers: Answers;
  readonly completedAt: Date;
}

export type Examination = CodeAcceptedExamination | CompletedExamination;
