import type { Answers } from "../answers";
import type { CompletedExamination, Examination, ExaminationId } from "./examination";

/** Where examinations are kept. In-memory for now; the database store comes with storage. */
export interface ExaminationStore {
  /** Stores a new examination. Refuses an id that is already stored. */
  insert(examination: Examination): Promise<void>;
  get(id: ExaminationId): Promise<Examination | null>;
  /**
   * Records the confirmed answers of an examination whose code was accepted, in one atomic step
   * (`UPDATE … WHERE id = $1 AND state = 'code-accepted' RETURNING *`). Returns null, changing
   * nothing, when there is no such examination or its answers were already confirmed: of two
   * confirmations of one examination exactly one succeeds.
   */
  complete(id: ExaminationId, answers: Answers, at: Date): Promise<CompletedExamination | null>;
}
