// The demographic form (metryczka) filled in before the access code. Until the tool builder
// exists every tool uses this seed form (INC-002 rule 8); the real field list per tool comes later.

import {
  ageBetween,
  compareCalendarDates,
  isAgeInRange,
  parseCalendarDate,
  type Age,
  type AgeRange,
  type CalendarDate,
} from "../age";
import type { ToolVersion } from "../tool-definition";

export const SEX_VALUES = ["female", "male"] as const;
export type Sex = (typeof SEX_VALUES)[number];

/** What the form sends: raw strings, as typed or picked. Never trusted. */
export interface DemographicsInput {
  readonly versionId: string;
  readonly sex: string;
  /** `YYYY-MM-DD`. */
  readonly birthDate: string;
  /** `YYYY-MM-DD`. */
  readonly examinationDate: string;
}

export interface Demographics {
  readonly versionId: string;
  readonly sex: Sex;
  readonly birthDate: CalendarDate;
  readonly examinationDate: CalendarDate;
  readonly age: Age;
}

export type DemographicsField = keyof DemographicsInput;

/** Why a field was refused. The interface turns each into its own Polish message. */
export type DemographicsError =
  | { readonly code: "required" }
  | { readonly code: "invalid-date" }
  | { readonly code: "birth-after-examination" }
  | { readonly code: "examination-in-future" }
  | { readonly code: "age-out-of-range"; readonly age: Age; readonly range: AgeRange };

export type DemographicsErrors = Partial<Record<DemographicsField, DemographicsError>>;

export interface DemographicsContext {
  readonly versions: readonly ToolVersion[];
  readonly ageRange: AgeRange;
  /** Today's date where the examination takes place. */
  readonly today: CalendarDate;
}

export type DemographicsResult =
  | { readonly ok: true; readonly value: Demographics }
  | { readonly ok: false; readonly errors: DemographicsErrors };

function readDate(text: string): CalendarDate | DemographicsError {
  if (text.trim() === "") return { code: "required" };
  return parseCalendarDate(text) ?? { code: "invalid-date" };
}

const isError = (value: CalendarDate | DemographicsError): value is DemographicsError => "code" in value;

/** The age while the form is being filled in, or null until both dates are valid and in order. */
export function liveAge(birthDate: string, examinationDate: string): Age | null {
  const birth = parseCalendarDate(birthDate);
  const examination = parseCalendarDate(examinationDate);
  return birth && examination ? ageBetween(birth, examination) : null;
}

/**
 * Checks the demographic form (INC-002 rule 12). Every field is required. The date of birth may not
 * be after the date of examination, the date of examination may not be in the future, and the age
 * must be within the tool's range. The age error is reported on the date of birth.
 */
export function validateDemographics(input: DemographicsInput, context: DemographicsContext): DemographicsResult {
  const errors: DemographicsErrors = {};

  // A tool with one version has nothing to choose: that version is used.
  const version =
    context.versions.length === 1 ? context.versions[0] : context.versions.find((v) => v.id === input.versionId);
  if (!version) errors.versionId = { code: "required" };

  const sex = SEX_VALUES.find((value) => value === input.sex);
  if (!sex) errors.sex = { code: "required" };

  const birth = readDate(input.birthDate);
  const examination = readDate(input.examinationDate);
  if (isError(birth)) errors.birthDate = birth;
  if (isError(examination)) {
    errors.examinationDate = examination;
  } else if (compareCalendarDates(examination, context.today) > 0) {
    errors.examinationDate = { code: "examination-in-future" };
  }

  let age: Age | null = null;
  if (!isError(birth) && !isError(examination)) {
    age = ageBetween(birth, examination);
    if (age === null) {
      errors.birthDate = { code: "birth-after-examination" };
    } else if (!isAgeInRange(age, context.ageRange)) {
      errors.birthDate = { code: "age-out-of-range", age, range: context.ageRange };
    }
  }

  if (!version || !sex || isError(birth) || isError(examination) || age === null || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: { versionId: version.id, sex, birthDate: birth, examinationDate: examination, age } };
}
