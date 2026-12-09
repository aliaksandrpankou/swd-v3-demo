// The PDJ demographic form (INC-004 criteria 5-9). The date and sex rules, the age and its range
// are the INC-002 rules (validateDemographics); PDJ adds the names, residence and education, and
// reports an age outside the range at the age field, with its own message.

import type { Age, AgeRange, CalendarDate } from "../age";
import {
  PDJ_EDUCATION_OPTIONS,
  PDJ_RESIDENCE_OPTIONS,
  type PdjEducation,
  type PdjFormFieldId,
  type PdjResidence,
  type PersonalDataPolicy,
  type ToolVersion,
} from "../tool-definition";
import { validateDemographics, type Demographics, type DemographicsError, type Sex } from "./demographics";

/** What the form sends: raw strings. Never trusted. */
export interface PdjFormInput {
  readonly firstName: string;
  readonly birthDate: string;
  readonly sex: string;
  readonly residence: string;
  readonly fatherEducation: string;
  readonly motherEducation: string;
  readonly examiner: string;
  readonly examinationDate: string;
}

export type PdjFormInputField = keyof PdjFormInput;

/** The PDJ-only data of an examination, next to the INC-002 demographics. */
export interface PdjDetails {
  readonly firstName: string;
  readonly examiner: string;
  readonly residence: PdjResidence;
  readonly fatherEducation: PdjEducation;
  readonly motherEducation: PdjEducation;
}

export type PdjFormError = DemographicsError | { readonly code: "too-long"; readonly max: number };

/** By field; an age outside the tool's range is reported at `age`. */
export type PdjFormErrors = Partial<Record<PdjFormFieldId, PdjFormError>>;

export interface PdjFormContext {
  readonly version: ToolVersion;
  readonly ageRange: AgeRange;
  readonly today: CalendarDate;
  readonly nameMaxLength: number;
}

export type PdjFormResult =
  | { readonly ok: true; readonly value: { readonly demographics: Demographics; readonly details: PdjDetails } }
  | { readonly ok: false; readonly errors: PdjFormErrors };

function readName(text: string, max: number): string | PdjFormError {
  const trimmed = text.trim().replace(/\s+/g, " ");
  if (trimmed === "") return { code: "required" };
  if (trimmed.length > max) return { code: "too-long", max };
  return trimmed;
}

function readChoice<V extends string>(options: readonly { readonly value: V }[], text: string): V | PdjFormError {
  return options.find((option) => option.value === text)?.value ?? { code: "required" };
}

/** Checks the PDJ form. Every field is required; the age is computed and must be within the range. */
export function validatePdjForm(input: PdjFormInput, context: PdjFormContext): PdjFormResult {
  const errors: PdjFormErrors = {};

  const shared = validateDemographics(
    { versionId: context.version.id, sex: input.sex, birthDate: input.birthDate, examinationDate: input.examinationDate },
    { versions: [context.version], ageRange: context.ageRange, today: context.today },
  );
  if (!shared.ok) {
    const { sex, birthDate, examinationDate } = shared.errors;
    if (sex) errors.sex = sex;
    if (examinationDate) errors.examinationDate = examinationDate;
    if (birthDate?.code === "age-out-of-range") errors.age = birthDate;
    else if (birthDate) errors.birthDate = birthDate;
  }

  const fields = {
    firstName: readName(input.firstName, context.nameMaxLength),
    examiner: readName(input.examiner, context.nameMaxLength),
    residence: readChoice(PDJ_RESIDENCE_OPTIONS, input.residence),
    fatherEducation: readChoice(PDJ_EDUCATION_OPTIONS, input.fatherEducation),
    motherEducation: readChoice(PDJ_EDUCATION_OPTIONS, input.motherEducation),
  };
  for (const [field, value] of Object.entries(fields)) {
    if (typeof value === "object") errors[field as keyof typeof fields] = value;
  }

  if (!shared.ok || Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      demographics: shared.value,
      details: {
        firstName: fields.firstName as string,
        examiner: fields.examiner as string,
        residence: fields.residence as PdjResidence,
        fatherEducation: fields.fatherEducation as PdjEducation,
        motherEducation: fields.motherEducation as PdjEducation,
      },
    },
  };
}

/** The data of a PDJ examination that a store or an export may keep. */
export interface ExportablePdjData {
  readonly sex: Sex;
  readonly age: Age;
  readonly examinationDate: CalendarDate;
  readonly residence: PdjResidence;
  readonly fatherEducation: PdjEducation;
  readonly motherEducation: PdjEducation;
  readonly firstName?: string;
  readonly examiner?: string;
  readonly birthDate?: CalendarDate;
}

/**
 * The one place that decides what of the person's data may be kept beyond the examination
 * (INC-004 criterion 9). With "report-only" the first name, the examiner and the birth date are
 * left out; they serve the report header and the age only.
 */
export function exportablePdjData(demographics: Demographics, details: PdjDetails, policy: PersonalDataPolicy): ExportablePdjData {
  const kept = {
    sex: demographics.sex,
    age: demographics.age,
    examinationDate: demographics.examinationDate,
    residence: details.residence,
    fatherEducation: details.fatherEducation,
    motherEducation: details.motherEducation,
  };
  if (policy === "report-only") return kept;
  return { ...kept, firstName: details.firstName, examiner: details.examiner, birthDate: demographics.birthDate };
}
