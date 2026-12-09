export type { ToolStatus, ToolSummary, ToolVersion } from "./tool-summary";
export {
  applyPublication,
  canStart,
  hasVersionChoice,
  isVisibleToDiagnostician,
  matchesSearch,
  normalizeForSearch,
  preselectVersion,
  visibleToDiagnostician,
  withReadiness,
} from "./tool-summary";
export type { AnswerItem, AnswerStep, ChoiceItem, MultiChoiceItem, SingleChoiceItem, WholeNumberItem } from "./answer-items";
export { answerItemsOf, answerStepsOf, dictionaryKeys, isChoiceItem, optionKey, toolFullName } from "./answer-items";
// Legacy PDJ constants of INC-004: nothing in the examination or the report reads them any more (both
// run on the stored tool definition). Still used by the admin screens for PDJ's report data, the
// old pdj-form and their tests; all of it is to be deleted (see the notes of PRACOWNIA-15).
export type {
  ChoiceFieldOption,
  PdjDefinition,
  PdjEducation,
  PdjFormField,
  PdjFormFieldId,
  PdjFormFrame,
  PdjItemId,
  PdjResidence,
  PdjSex,
  PersonalDataPolicy,
} from "./pdj/definition";
export { PDJ_DEFINITION, PDJ_EDUCATION_OPTIONS, PDJ_ITEM_IDS, PDJ_RESIDENCE_OPTIONS, PDJ_SEX_OPTIONS } from "./pdj/definition";
export type { ReportTemplate } from "./pdj/report-template";
export type { CalculationStep, DefinitionError, FieldDefinition, ParseResult, StenBand, StepKind, ToolDefinition } from "./schema";
export { parseToolDefinition, toolDefinitionSchema } from "./schema";
export type { AnswerEntry, AnswerMap, FieldError, FieldErrorCode, ValidAnswer, ValidationResult } from "./fields";
export { resolveActiveFields, validateAnswers } from "./fields";
